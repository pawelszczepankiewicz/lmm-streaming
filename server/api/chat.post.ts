import { ChatRequestSchema, DemoOptionsSchema, type StreamEvent } from '#shared/types/chat'
import { createChunker } from '../utils/chunker'
import { pickScenario, playScenario } from '../utils/mockModel'

// Endpoint, który napędza demo. Ma ten sam kształt co produkcyjne proxy do
// Bedrock czy Anthropic API, tylko zamiast modelu odtwarza skryptowany
// scenariusz. Walidacja, nagłówki SSE, heartbeat, przerywanie i błędy są prawdziwe.
export default defineEventHandler(async (event) => {
  const { messages } = await readValidatedBody(event, ChatRequestSchema.parse)
  const options = await getValidatedQuery(event, DemoOptionsSchema.parse)

  // Błędy HTTP (401, 429, 500) idą zwykłą odpowiedzią, zanim zacznie się stream
  if (options.fault === 'rate-limit') {
    setResponseHeader(event, 'Retry-After', 10)
    throw createError({ statusCode: 429, statusMessage: 'Too Many Requests' })
  }

  // klient zamknął kartę albo kliknął „Stop”, więc przerywamy generowanie
  const abort = new AbortController()
  event.node.res.on('close', () => abort.abort())

  setResponseHeaders(event, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
  })

  const question = messages.findLast(m => m.role === 'user')?.content ?? ''
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const out = createChunker(controller, options.chunking)
      let id = 0
      const send = (payload: StreamEvent) =>
        out.write(encoder.encode(`id: ${++id}\ndata: ${JSON.stringify(payload)}\n\n`))
      const heartbeat = async () => {
        await out.write(encoder.encode(': ping\n\n'))
        out.flush()
      }

      try {
        const events = playScenario(pickScenario(question), { ...options, signal: abort.signal, heartbeat })
        for await (const evt of events) await send(evt)
      } catch (err) {
        if (!abort.signal.aborted) {
          console.error('[chat]', err)                           // szczegóły do logów, nie do użytkownika
          await send({ type: 'error', message: 'Model przestał odpowiadać. Spróbuj ponownie.', retryable: true })
        }
      } finally {
        if (abort.signal.aborted) console.info('[chat] klient się rozłączył, generowanie przerwane')
        try {
          out.flush()
          controller.close()
        } catch {}
      }
    },
    cancel: () => abort.abort(),
  })

  return sendStream(event, stream)
})
