import { z } from 'zod'

// Karta produktu przychodzi z danych sklepu (wynik narzędzia), nie z tekstu modelu.
// Ten sam schemat waliduje dane na serwerze i w widgecie przed renderem.
export const ProductCardSchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number().nonnegative(),
  currency: z.literal('PLN'),
  inStock: z.boolean(),
  tagline: z.string(),
  hue: z.number().min(0).max(360),
})
export type ProductCard = z.infer<typeof ProductCardSchema>

// #region stream-event
// Własny, mały protokół między backendem a widgetem. Frontend nie wie,
// czy pod spodem jest Bedrock, Anthropic API czy (jak w tym demo) symulacja.
export type StreamEvent =
  | { type: 'text-delta'; text: string }
  | { type: 'tool-status'; label: string }            // np. „Szukam butów do biegania…”
  | { type: 'products'; items: ProductCard[] }        // dane do kart produktów
  | { type: 'error'; message: string; retryable?: boolean }
  | { type: 'done'; stopReason?: StopReason; messageId?: string }

export type StopReason = 'end_turn' | 'max_tokens' | 'refusal'
// #endregion stream-event

// #region message
export type MessagePart =
  | { type: 'text'; text: string }
  | { type: 'products'; items: ProductCard[] }

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  parts: MessagePart[]
  status: 'streaming' | 'done' | 'error' | 'aborted'
  stopReason?: StopReason
  createdAt: number
}
// #endregion message

// Walidacja wejścia endpointu: limity długości i liczby wiadomości to też kontrola kosztów.
export const ChatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(4000),
      }),
    )
    .min(1)
    .max(40),
})
export type ChatRequest = z.infer<typeof ChatRequestSchema>

// Parametry demo: tempo „modelu”, sposób cięcia chunków i wstrzykiwana awaria.
export const DemoOptionsSchema = z.object({
  speed: z.enum(['fast', 'normal', 'slow']).default('normal'),
  chunking: z.enum(['natural', 'random']).default('natural'),
  fault: z.enum(['none', 'error', 'drop', 'max-tokens', 'rate-limit']).default('none'),
})
export type DemoOptions = z.infer<typeof DemoOptionsSchema>
