export interface Topic {
  slug: 'streaming' | 'interfejs-czatu'
  number: string
  title: string
  short: string
  lead: string
}

export const TOPICS: Topic[] = [
  {
    slug: 'streaming',
    number: '01',
    title: 'Streaming odpowiedzi LLM',
    short: 'Streaming',
    lead: 'Jak odpowiedź modelu płynie token po tokenie z dostawcy LLM, przez backend Nuxt, do przeglądarki. SSE, fetch + ReadableStream, przerywanie, błędy w połowie streamu, buforujące proxy i testy.',
  },
  {
    slug: 'interfejs-czatu',
    number: '02',
    title: 'Interfejs czatu',
    short: 'Interfejs czatu',
    lead: 'Jak zbudować widget asystenta AI, który dobrze pokazuje spływającą odpowiedź: model wiadomości, composable useChat, bezpieczny markdown, auto-scroll, karty produktów, UX czekania i dostępność.',
  },
]

export function findTopic(slug: string): Topic | undefined {
  return TOPICS.find(t => t.slug === slug)
}
