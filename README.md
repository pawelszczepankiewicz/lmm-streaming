# Czat AI ze streamingiem: prezentacja z działającym demo

Dwa połączone tematy, **streaming odpowiedzi LLM** i **interfejs czatu**, pokazane w aplikacji Nuxt 4
razem z demo, w którym widać każdy chunk i każdy event.

- `/` – przegląd: droga jednej odpowiedzi (przeglądarka → backend → dostawca LLM)
- `/streaming` – SSE, `fetch` + `ReadableStream`, przerywanie, błędy w połowie streamu, buforujące proxy, testy
- `/interfejs-czatu` – model wiadomości, `useChat`, bezpieczny markdown, auto-scroll, karty produktów, dostępność
- `/demo` – czat ze streamingiem + inspektor streamu (surowe chunki, eventy po parserze, TTFT) i wstrzykiwane awarie

## Uruchomienie

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Vitest
npm run typecheck  # vue-tsc
npm run build && node .output/server/index.mjs
```

Wymaga Node 20+. Nie potrzeba żadnych kluczy API.

### Dane autora w stopce

W repozytorium nie ma danych osobowych. Stopkę wypełniają opcjonalne zmienne środowiskowe
(lista w `.env.example`): lokalnie w pliku `.env` (jest w `.gitignore`), na hostingu w ustawieniach projektu.
Strony są prerenderowane, więc zmienne muszą być ustawione w czasie buildu. Puste pola są ukrywane.

## Co jest prawdziwe, a co symulowane

**Model jest symulowany** (`server/utils/mockModel.ts`): odpowiedzi są skryptowane. Cała reszta działa naprawdę:

- endpoint `server/api/chat.post.ts` waliduje wejście (zod), wysyła `text/event-stream` z heartbeatem,
  przerywa generowanie, gdy klient się rozłączy, i zgłasza błędy w streamie;
- widget czyta stream przez `fetch` i ręczny parser SSE (`shared/utils/readSSE.ts`);
- w panelu demo można włączyć losowe cięcie chunków (także w środku znaków UTF-8), błąd w połowie odpowiedzi,
  zerwane połączenie, limit tokenów i HTTP 429.

Podmiana na prawdziwy model to zmiana wnętrza endpointu (szkic dla AWS Bedrock jest na stronie `/streaming`, sekcja 8).
Protokół eventów i frontend zostają bez zmian.

## Kod na stronach = kod, który działa

Bloki kodu oznaczone „z repozytorium” są wczytywane z plików źródłowych podczas renderowania treści:

````md
```ts file=shared/utils/readSSE.ts
```

```ts file=app/components/chat/ChatMessageList.vue region=autoscroll
```
````

Fragmenty wskazuje się znacznikami `// #region nazwa` / `<!-- #region nazwa -->`. Brakujący plik lub region
przerywa build, więc treść nie rozjedzie się z kodem.

## Struktura

```
content/                 treść tematów (markdown)
shared/                  wspólne dla serwera i widgetu: typy eventów, schematy zod, parser SSE
server/api/chat.post.ts  endpoint SSE napędzający demo
server/utils/            symulowany model, „złośliwa sieć” (chunker), renderer treści (markdown-it + Shiki)
app/composables/         useChat, inspektor streamu, scroll-spy
app/components/chat/     widget czatu: panel, lista, wiadomość, markdown, karty produktów, pole tekstowe
app/components/demo/     ustawienia demo i inspektor streamu
tests/                   Vitest: parser SSE, useChat, sanityzacja, chunker, wstawianie plików
```

## Wdrożenie

Strony z treścią są prerenderowane, a `/api/chat` potrzebuje środowiska z obsługą odpowiedzi strumieniowych.
Przetestowane lokalnie na Node (`node .output/server/index.mjs`). Na Vercel preset Nitro wykrywa się automatycznie;
alternatywnie zwykły serwer Node w kontenerze (Render, Fly.io, Railway). Po wdrożeniu sprawdź demo na docelowym
adresie, bo niektóre proxy buforują odpowiedzi strumieniowe (patrz `/streaming`, sekcja 7).
