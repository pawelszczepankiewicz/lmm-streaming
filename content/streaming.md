### 1. Po co streamować odpowiedź modelu?

**W skrócie:** Model generuje tekst token po tokenie, a pełna odpowiedź może trwać kilkanaście sekund. Dzięki streamingowi pierwsze słowa pojawiają się po ułamku sekundy (TTFT, *time to first token*). Interfejs wydaje się szybki, a użytkownik może przerwać, jeśli odpowiedź idzie w złą stronę.

Rozwinięcie:
- Całkowity czas generowania się nie zmienia. Zmienia się czas, który użytkownik *odczuwa* jako czekanie.
- Długie odpowiedzi bez streamingu łatwo wpadają w timeouty load balancera, proxy albo funkcji serverless.
- Koszty streamingu: trudniejsza obsługa błędów (status 200 jest już wysłany), nie da się zwalidować całej odpowiedzi przed pokazaniem, trudniej cache'ować.

### 2. Jakie są sposoby przesłania streamu do przeglądarki?

**W skrócie:** Do czatu z LLM: `fetch` z POST-em i czytanie `response.body` jako streamu w formacie SSE. `EventSource` odpada, bo obsługuje tylko GET i nie przyjmuje nagłówków. WebSocket to przerost formy, bo komunikacja jest w praktyce jednokierunkowa: pytanie, potem strumień odpowiedzi.

| Sposób | Kierunek | Plusy | Minusy | Kiedy |
|---|---|---|---|---|
| SSE przez `EventSource` | serwer → klient | prosty, sam się łączy ponownie, `Last-Event-ID` | **tylko GET**, nie da się dodać nagłówków (np. `Authorization`) | powiadomienia, stream istniejącego zadania |
| SSE/NDJSON przez `fetch` + `ReadableStream` | serwer → klient | POST z body, nagłówki, `AbortController` | parser i ponawianie piszesz sam | **standard dla czatów LLM** |
| WebSocket | w obie strony | pełny dupleks, niskie opóźnienia | osobna infrastruktura (sticky sessions, skalowanie), własny protokół | głos, real-time, współpraca na żywo |
| Long polling | — | działa wszędzie | opóźnienia, narzut | rozwiązania legacy |

Wzorzec dwuetapowy: POST tworzy „zadanie” i zwraca jego id, a potem przeglądarka otwiera `EventSource('/api/runs/<id>/stream')`. Ułatwia to wznawianie zerwanego streamu (patrz pytanie 11).

### 3. Jak wygląda format SSE?

```
id: 1
data: {"type":"text-delta","text":"Cześć"}

: komentarz, np. heartbeat

id: 2
data: {"type":"done"}

```

Zasady:
- Nagłówek `Content-Type: text/event-stream`.
- Event to kilka linii `pole: wartość`. **Eventy rozdziela pusta linia** (`\n\n`).
- Pola: `data` (może wystąpić kilka razy, wtedy łączy się je znakiem `\n`), `event` (typ, domyślnie `message`), `id`, `retry`.
- Linia zaczynająca się od `:` to komentarz. Używa się go jako heartbeat, żeby proxy nie zamknęło bezczynnego połączenia.
- Popularna alternatywa to NDJSON: jeden JSON na linię (`application/x-ndjson`).

[▶ Surowe eventy w inspektorze demo](/demo?ask=streaming)

### 4. Napisz klienta, który czyta stream z `fetch`

```ts file=shared/utils/readSSE.ts
```

Użycie:

```ts
const res = await fetch('/api/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ messages }),
  signal: controller.signal,
})
if (!res.ok) throw new Error(`HTTP ${res.status}`)   // błędy HTTP przychodzą normalnie, nie jako stream

for await (const evt of readSSE(res)) {
  const payload = JSON.parse(evt.data) as StreamEvent
  // obsługa eventów: composable useChat w temacie „Interfejs czatu”
}
```

Na co zwrócić uwagę:
1. **Chunk to nie event.** Sieć tnie dane dowolnie: jeden chunk może zawierać pół eventu albo trzy eventy. Dlatego jest bufor, dzielenie po `\n\n`, a niekompletna reszta czeka na kolejny chunk.
2. **UTF-8 i polskie znaki.** „ł” to 2 bajty, „€” to 3. Znak może zostać przecięty między chunkami. `TextDecoderStream` albo `new TextDecoder().decode(chunk, { stream: true })` przechowuje niedokończony znak do następnego chunka. Dekodowanie każdego chunka osobno daje w tekście znaki `�`.
3. `res.ok` sprawdzasz przed czytaniem, bo 401, 429 czy 500 przychodzą jako zwykła odpowiedź.
4. `finally` z `reader.cancel()` zapobiega wiszącemu połączeniu, gdy konsument przerwie pętlę.

Pełna obsługa eventów jest w [composable `useChat`](/interfejs-czatu#3-napisz-composable-usechat).

[▶ Losowe cięcie chunków w demo](/demo?chunking=random&ask=streaming)

### 5. Jak przerwać generowanie (przycisk „Stop”)?

**W skrócie:** Przez `AbortController`. Przekazuję `signal` do `fetch`, a `controller.abort()` zrywa połączenie. `fetch` albo `reader.read()` rzuca wtedy `AbortError`, który obsługuję jako „przerwane przez użytkownika”, a nie jako błąd. To, co już przyszło, zostaje w wiadomości ze statusem `aborted`.

Ważne: **serwer też musi przerwać wywołanie modelu.** Inaczej generowanie leci dalej, a płacimy za tokeny, których nikt nie zobaczy. W Nitro nasłuchuję zamknięcia odpowiedzi (`event.node.res.on('close')`) i przekazuję `AbortSignal` do SDK modelu (przykład niżej).

```ts
const controller = new AbortController()
fetch('/api/chat', { method: 'POST', body, signal: controller.signal })
stopButton.onclick = () => controller.abort()

// timeout połączony z ręcznym przerwaniem:
const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)])
```

Pułapka: `AbortController` jest jednorazowy, więc na każde zapytanie tworzysz nowy.

[▶ Wolny model i przycisk Stop w demo](/demo?speed=slow&ask=buty)

### 6. Co, jeśli błąd wystąpi w połowie streamu?

**W skrócie:** Status 200 i nagłówki zostały już wysłane, więc serwer nie zmieni statusu. Błąd wysyła się w samym streamie jako osobny event (`{ type: 'error' }`). Frontend zostawia częściową odpowiedź, oznacza wiadomość jako `error` i pokazuje przycisk „Ponów”.

Przypadki, które trzeba rozróżnić:
- **zerwane połączenie** (sieć, timeout proxy): `reader.read()` rzuca wyjątek;
- **błąd modelu lub serwera:** przychodzi event `error`;
- **stream skończył się bez eventu `done`:** też traktuj jako błąd, bo coś po drodze ucięło odpowiedź;
- **odpowiedź ucięta przez limit tokenów** (`stop_reason: max_tokens`): pokaż informację, że odpowiedź jest niepełna;
- **odmowa modelu** (np. `stop_reason: refusal` w API Anthropic): pokaż komunikat zamiast pustej wiadomości.

Nie ponawiaj automatycznie w nieskończoność, bo każde generowanie kosztuje. Rozsądnie: jedna automatyczna próba przy błędzie sieci *przed pierwszym tokenem*, potem przycisk „Ponów”.

[▶ Błąd w połowie odpowiedzi](/demo?fault=error&ask=buty) [▶ Zerwane połączenie](/demo?fault=drop&ask=streaming) [▶ Limit tokenów](/demo?fault=max-tokens&ask=streaming)

### 7. Dlaczego stream przychodzi „cały naraz” na końcu?

**W skrócie:** Coś po drodze buforuje odpowiedź. Najczęściej reverse proxy (nginx), kompresja (gzip i brotli czekają na więcej danych) albo platforma serverless bez wsparcia streamingu.

Rozwiązania:
- nagłówki: `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no` (dla nginx);
- wyłączenie kompresji dla tej ścieżki;
- heartbeat (`: ping\n\n` co ~15 s), żeby load balancer nie zamknął bezczynnego połączenia (np. domyślny idle timeout AWS ALB to 60 s, a model może długo „myśleć” albo czekać na narzędzie);
- sprawdzenie, czy hosting w ogóle wspiera odpowiedzi strumieniowe.

### 8. Jak wygląda endpoint w Nuxt, który proxuje stream z modelu?

Szkic dla AWS Bedrock (Converse API):

```ts
// server/api/chat.post.ts
import { BedrockRuntimeClient, ConverseStreamCommand } from '@aws-sdk/client-bedrock-runtime'
import { z } from 'zod'

const bedrock = new BedrockRuntimeClient({ region: 'eu-central-1' })

const Body = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().min(1).max(4000),
  })).min(1).max(40),
})

const SYSTEM_PROMPT = 'Jesteś asystentem zakupowym sklepu…'

export default defineEventHandler(async (event) => {
  const { messages } = await readValidatedBody(event, Body.parse)   // walidacja = kontrola kosztów
  const config = useRuntimeConfig(event)

  // klient zamknął kartę albo kliknął „Stop”, więc przerywamy model i nie płacimy za resztę
  const abort = new AbortController()
  event.node.res.on('close', () => abort.abort())

  setResponseHeaders(event, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
  })

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
      try {
        const res = await bedrock.send(new ConverseStreamCommand({
          modelId: config.bedrockModelId,                     // z env, nie z kodu
          system: [{ text: SYSTEM_PROMPT }],
          messages: messages.map(m => ({ role: m.role, content: [{ text: m.content }] })),
          inferenceConfig: { maxTokens: 2048 },
        }), { abortSignal: abort.signal })

        for await (const chunk of res.stream ?? []) {
          const text = chunk.contentBlockDelta?.delta?.text
          if (text) send({ type: 'text-delta', text })
          if (chunk.messageStop) send({ type: 'done', stopReason: chunk.messageStop.stopReason })
        }
      } catch (err) {
        if (!abort.signal.aborted) {
          console.error(err)                                   // szczegóły do logów, nie do użytkownika
          send({ type: 'error', message: 'Coś poszło nie tak. Spróbuj ponownie.' })
        }
      } finally {
        try { controller.close() } catch {}
      }
    },
  })

  return sendStream(event, stream)
})
```

Co tu jest ważne:
- **walidacja wejścia:** limit długości i liczby wiadomości, bo każdy token kosztuje;
- **system prompt i klucze tylko na serwerze;**
- **własny prosty protokół eventów** zamiast przekazywania surowych eventów dostawcy. Frontend nie zależy od tego, czy pod spodem jest Bedrock, Anthropic API czy coś innego;
- **przerwanie modelu po rozłączeniu klienta;**
- **błędy wysyłane w streamie,** bez szczegółów technicznych dla użytkownika.

Endpoint, który napędza demo, ma ten sam kształt. Zamiast Bedrock odtwarza skryptowany scenariusz, ale walidacja, nagłówki, heartbeat, przerywanie i błędy działają naprawdę:

```ts file=server/api/chat.post.ts
```

### 9. Jak zaprojektować protokół eventów między backendem a frontendem?

```ts file=shared/types/chat.ts region=stream-event
```

Zasady:
- **discriminated union** z polem `type` (TypeScript zawęża typ w `switch`);
- małe eventy i jawne zakończenie (`done`);
- **nieznane typy eventów frontend ignoruje** (loguje), zamiast się wywracać. Backend może dodać nowy typ, a stary widget dalej działa;
- `messageId` przydaje się do feedbacku (👍/👎) i debugowania;
- typ leży w `shared/`, więc serwer i widget korzystają z tej samej definicji.

### 10. Jak wyglądają tool calls w streamie i co z nimi robi frontend?

**W skrócie:** W trakcie odpowiedzi model może poprosić o narzędzie, np. `search_products`. Backend wtedy wstrzymuje tekst, wykonuje narzędzie, oddaje wynik modelowi, a model pisze dalej. Frontend narzędzi nie wykonuje. Dostaje event statusu („Szukam produktów…”) i gotowe dane do wyrenderowania, np. karty produktów.

Szczegóły:
- Pętla po stronie serwera: model → `tool_use` → wykonanie → `tool_result` → model → … aż do `end_turn`.
- W API Anthropic argumenty narzędzia też przychodzą strumieniowo jako fragmenty JSON (`input_json_delta`). Parsuje się je dopiero po zamknięciu bloku.
- W Bedrock Converse: `contentBlockStart` z `toolUse`, delty z `toolUse.input`, a na końcu `messageStop` ze `stopReason: 'tool_use'`.
- UX: status narzędzia zamiast „martwej” ciszy. Długie wyszukiwanie bez informacji wygląda jak zawieszenie.
- W czasie narzędzia nie płynie tekst, więc to dobry moment na heartbeat (w demo widać go w zakładce „Chunki” jako `: ping`).

[▶ Narzędzie i karty produktów w demo](/demo?ask=buty)

### 11. Czy da się wznowić zerwany stream?

**W skrócie:** Domyślnie nie. Gdy `fetch` się zerwie, odpowiedź przepada. Żeby wznawiać, serwer musi generować odpowiedź niezależnie od połączenia i zapisywać eventy z numerami (np. w Redis), a klient doczytuje od ostatniego `id` (`Last-Event-ID`). Przydaje się na telefonach (zmiana karty, utrata zasięgu), ale w MVP zwykle wystarczy przycisk „Ponów”.

### 12. Jak testować streaming?

- **Unit (Vitest):** parser SSE na ręcznie zbudowanym `ReadableStream`. Przypadki: event podzielony na dwa chunki, kilka eventów w jednym chunku, polski znak przecięty w połowie bajtów, `\r\n`.
- **Komponent:** mock `fetch` zwracający `new Response(stream)` i sprawdzenie stanów `streaming → done / error / aborted`.
- **E2E (Playwright):** `page.route()` zwracające odpowiedź SSE, test przycisku „Stop”.
- **Ręcznie:** throttling w DevTools (Slow 3G), wyłączenie sieci w trakcie odpowiedzi.

Jeden z testów parsera w tym repozytorium:

```ts file=tests/readSSE.test.ts region=utf8
```

Pozostałe sprawdzają m.in. cięcie bajt po bajcie, CRLF przecięte między chunkami, komentarze i zamknięcie połączenia po `break`. Uruchomienie: `npm test`.

### 13. Gotowe biblioteki

- `eventsource-parser`: sprawdzony parser SSE.
- **Vercel AI SDK** (`ai`, `@ai-sdk/vue`): gotowy protokół streamu i zarządzanie stanem czatu w Vue.
- SDK dostawców (Anthropic, AWS): obsługa streamu po stronie serwera.

**Moje podejście:** rozumiem, co jest pod spodem, i umiem napisać to ręcznie (tak działa to demo), ale w produkcji sięgnąłbym po sprawdzony parser albo AI SDK, chyba że zespół ma już własny protokół eventów.
