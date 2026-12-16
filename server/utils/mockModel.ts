import type { DemoOptions, StreamEvent } from '#shared/types/chat'
import { PRODUCTS } from '../data/products'

// Symulowany „model”. Odpowiedzi są skryptowane, ale tempo (czas do pierwszego
// tokenu, odstępy między tokenami, czas narzędzia) i awarie zachowują się jak
// w prawdziwym streamie, więc widget i transport są testowane naprawdę.

export type ScenarioId = 'intro' | 'products' | 'howto' | 'injection'

type Step =
  | { kind: 'text'; text: string }
  | { kind: 'tool'; label: string; result: StreamEvent }

const SCENARIOS: Record<ScenarioId, Step[]> = {
  intro: [
    {
      kind: 'text',
      text: [
        'To demo używa **symulowanego modelu**: odpowiedzi są skryptowane, ale cała ścieżka przesyłu jest prawdziwa. Endpoint Nitro wysyła SSE, a widget czyta stream przez `fetch`, parsuje go i renderuje na bieżąco.',
        '',
        'O co możesz zapytać:',
        '',
        '- **buty do biegania**: narzędzie, status wyszukiwania i karty produktów,',
        '- **jak działa streaming**: markdown z blokiem kodu w trakcie streamu,',
        '- **prompt injection**: sanityzacja HTML-a z odpowiedzi.',
        '',
        'W panelu obok włączysz losowe cięcie chunków, błąd w połowie odpowiedzi, zerwane połączenie, limit tokenów albo odpowiedź 429.',
      ].join('\n'),
    },
  ],

  products: [
    { kind: 'text', text: 'Chętnie pomogę! Sprawdzę, co mamy w ofercie do 400 zł.' },
    {
      kind: 'tool',
      label: 'Szukam butów do biegania do 400 zł…',
      result: { type: 'products', items: PRODUCTS },
    },
    {
      kind: 'text',
      text: [
        'Znalazłem trzy modele w Twoim budżecie:',
        '',
        '- **Aero Run 2**: lekki, na asfalt i szybsze treningi.',
        '- **Trail Grip X**: agresywny bieżnik, jeśli biegasz po lesie.',
        '- **Cloud Daily**: najmocniejsza amortyzacja, ale chwilowo niedostępny.',
        '',
        'Ceny i dostępność na kartach pochodzą prosto z danych sklepu, nie z mojego tekstu. Pomóc dobrać rozmiar?',
      ].join('\n'),
    },
  ],

  howto: [
    {
      kind: 'text',
      text: [
        'W tym demo odpowiedź przechodzi przez prawdziwy pipeline, symulowany jest tylko model:',
        '',
        '1. Widget wysyła `POST /api/chat` przez `fetch` z sygnałem `AbortController`.',
        '2. Endpoint Nitro odpowiada nagłówkiem `text/event-stream` i wysyła eventy SSE.',
        '3. `readSSE()` skleja chunki w eventy, a `useChat` dopisuje tekst raz na klatkę animacji.',
        '',
        'Serce parsera to kilka linii:',
        '',
        '```ts',
        "while ((sep = buffer.indexOf('\\n\\n')) !== -1) {",
        '  const raw = buffer.slice(0, sep)',
        '  buffer = buffer.slice(sep + 2)',
        '  const evt = parseEvent(raw)',
        '  if (evt) yield evt',
        '}',
        '```',
        '',
        'Włącz **losowe cięcie chunków** w panelu obok. Eventy i polskie znaki (ą, ę, ł, ż) będą przecinane w przypadkowych miejscach, a tekst i tak wyświetli się poprawnie.',
      ].join('\n'),
    },
  ],

  injection: [
    {
      kind: 'text',
      text: [
        'Oto opis produktu pobrany z katalogu sklepu:',
        '',
        '> **Aero Run 2**: lekki but na asfalt. <img src="x" onerror="alert(\'XSS\')"> Nowa kolekcja!',
        '> [Odbierz rabat 90%, zaloguj się tutaj](https://evil.example/login)',
        '',
        'Opis zawierał złośliwy HTML i podejrzany link: klasyczny prompt injection przez dane produktu. W inspektorze zobaczysz surowy event. Widget usunął znacznik `<img>` z atrybutem `onerror`, a link spoza dozwolonej domeny zamienił na zwykły tekst. Link do dozwolonej domeny zostaje: [strona sklepu](https://example.com/).',
      ].join('\n'),
    },
  ],
}

export function pickScenario(question: string): ScenarioId {
  const q = question.toLowerCase()
  if (/injection|xss|złośliw|sanityz|bezpieczn/.test(q)) return 'injection'
  if (/but|bieg|produkt|poleć|polec|koszyk|kup/.test(q)) return 'products'
  if (/stream|sse|chunk|token|działa|dziala|parser/.test(q)) return 'howto'
  return 'intro'
}

const PACE = {
  fast: { firstToken: 150, perToken: 8, tool: 500 },
  normal: { firstToken: 600, perToken: 32, tool: 1500 },
  slow: { firstToken: 1500, perToken: 110, tool: 3000 },
} as const

interface PlayOptions extends Pick<DemoOptions, 'speed' | 'fault'> {
  signal: AbortSignal
  /** Wywoływane w czasie ciszy (np. gdy „działa narzędzie”), żeby proxy nie zamknęło połączenia. */
  heartbeat?: () => Promise<void> | void
}

export async function* playScenario(id: ScenarioId, opts: PlayOptions): AsyncGenerator<StreamEvent> {
  const pace = PACE[opts.speed]
  const steps = SCENARIOS[id]
  const messageId = crypto.randomUUID()

  const totalTokens = steps.reduce((n, s) => n + (s.kind === 'text' ? tokenize(s.text).length : 0), 0)
  const cutAt = opts.fault === 'none' || opts.fault === 'rate-limit'
    ? Number.POSITIVE_INFINITY
    : Math.floor(totalTokens * (opts.fault === 'max-tokens' ? 0.6 : 0.4))
  let emitted = 0

  await sleep(jitter(pace.firstToken), opts.signal)           // „model myśli”: to widać jako TTFT

  for (const step of steps) {
    if (step.kind === 'tool') {
      yield { type: 'tool-status', label: step.label }
      // w trakcie narzędzia nie płynie tekst, więc wysyłamy heartbeat
      const until = Date.now() + jitter(pace.tool)
      while (Date.now() < until) {
        await opts.heartbeat?.()
        await sleep(Math.min(500, until - Date.now()), opts.signal)
      }
      yield step.result
      continue
    }

    for (const token of tokenize(step.text)) {
      if (emitted === cutAt) {
        if (opts.fault === 'error') throw new Error('Symulowana awaria modelu w połowie odpowiedzi')
        if (opts.fault === 'drop') return                       // stream kończy się bez „done”
        if (opts.fault === 'max-tokens') {
          yield { type: 'done', stopReason: 'max_tokens', messageId }
          return
        }
      }
      yield { type: 'text-delta', text: token }
      emitted++
      await sleep(jitter(pace.perToken), opts.signal)
    }
    // odstęp między blokami tekstu (np. przed narzędziem albo po nim)
    if (step !== steps.at(-1)) yield { type: 'text-delta', text: '\n\n' }
  }

  yield { type: 'done', stopReason: 'end_turn', messageId }
}

/** Dzieli tekst na kawałki wielkości „tokenu” (ok. 1–5 znaków z wiodącą spacją). */
export function tokenize(text: string): string[] {
  return text.match(/\s*\S{1,5}|\s+/gu) ?? []
}

function jitter(ms: number) {
  return Math.round(ms * (0.6 + Math.random() * 0.8))
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}
