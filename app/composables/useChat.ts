import { ref, computed, onScopeDispose, toValue, type MaybeRefOrGetter } from 'vue'
import { readSSE } from '#shared/utils/readSSE'
import {
  ProductCardSchema,
  type ChatMessage,
  type MessagePart,
  type StreamEvent,
} from '#shared/types/chat'

const ProductsSchema = ProductCardSchema.array()

export interface UseChatOptions {
  endpoint?: MaybeRefOrGetter<string>
  /** Własny fetch: w demo podpina inspektor streamu, w testach mock. */
  fetch?: typeof globalThis.fetch
}

export function useChat({
  endpoint = '/api/chat',
  fetch: fetcher = (...args) => globalThis.fetch(...args),
}: UseChatOptions = {}) {
  const messages = ref<ChatMessage[]>([])
  const toolStatus = ref<string | null>(null)
  const error = ref<string | null>(null)
  const isStreaming = computed(() => messages.value.at(-1)?.status === 'streaming')
  let controller: AbortController | null = null

  async function send(text: string) {
    const content = text.trim()
    if (!content || isStreaming.value) return          // blokada podwójnego wysłania
    error.value = null

    messages.value.push(createMessage('user', [{ type: 'text', text: content }], 'done'))
    messages.value.push(createMessage('assistant', [], 'streaming'))
    // UWAGA: bierzemy obiekt Z TABLICY (reaktywne proxy). Mutacje lokalnego
    // obiektu sprzed push() nie odświeżyłyby widoku.
    const msg = messages.value[messages.value.length - 1]!

    // Batchowanie tokenów: najwyżej jedna aktualizacja DOM na klatkę animacji
    let pending = ''
    let frame = 0
    const flush = () => {
      frame = 0
      if (!pending) return
      const last = msg.parts.at(-1)
      if (last?.type === 'text') last.text += pending
      else msg.parts.push({ type: 'text', text: pending })
      pending = ''
    }

    const ctrl = new AbortController()
    controller = ctrl
    try {
      const res = await fetcher(toValue(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: toApiHistory(messages.value) }),
        signal: ctrl.signal,
      })
      if (!res.ok) throw new Error(httpErrorMessage(res))  // błędy HTTP przychodzą normalnie, nie jako stream

      let finished = false
      for await (const evt of readSSE(res)) {
        const e = JSON.parse(evt.data) as StreamEvent
        switch (e.type) {
          case 'text-delta':
            toolStatus.value = null
            pending += e.text
            if (!frame) frame = requestAnimationFrame(flush)
            break
          case 'tool-status':
            toolStatus.value = e.label
            break
          case 'products': {
            toolStatus.value = null
            // zepsuty event nie może wywrócić widgetu: walidacja przed renderem
            const items = ProductsSchema.safeParse(e.items)
            if (!items.success) {
              console.warn('Niepoprawne dane produktów', items.error)
              break
            }
            flush()
            msg.parts.push({ type: 'products', items: items.data })
            break
          }
          case 'error':
            throw new Error(e.message)
          case 'done':
            finished = true
            msg.stopReason = e.stopReason
            break
          default:
            console.warn('Nieznany event', e)            // kompatybilność w przód
        }
      }
      if (!finished) throw new Error('Połączenie zostało przerwane.')
      cancelAnimationFrame(frame)
      flush()
      msg.status = 'done'
    } catch (err) {
      cancelAnimationFrame(frame)
      flush()                                             // zostawiamy to, co już przyszło
      if (ctrl.signal.aborted) msg.status = 'aborted'
      else {
        msg.status = 'error'
        error.value = err instanceof Error ? err.message : 'Nieznany błąd'
      }
    } finally {
      toolStatus.value = null
      if (controller === ctrl) controller = null
    }
  }

  function stop() {
    controller?.abort()
  }

  function retry() {
    if (isStreaming.value) return
    const idx = messages.value.findLastIndex(m => m.role === 'user')
    if (idx === -1) return
    const text = textOf(messages.value[idx]!)
    messages.value.splice(idx)                            // usuń pytanie i nieudaną odpowiedź
    send(text)
  }

  function reset() {
    stop()
    messages.value = []
    error.value = null
  }

  onScopeDispose(stop)                                    // odmontowanie widgetu przerywa stream
  return { messages, isStreaming, toolStatus, error, send, stop, retry, reset }
}

function createMessage(role: ChatMessage['role'], parts: MessagePart[], status: ChatMessage['status']): ChatMessage {
  return { id: crypto.randomUUID(), role, parts, status, createdAt: Date.now() }
}

export function textOf(m: ChatMessage) {
  return m.parts.flatMap(p => (p.type === 'text' ? [p.text] : [])).join('')
}

// Do API wysyłamy tylko zakończone wiadomości i tylko tekst
function toApiHistory(msgs: ChatMessage[]) {
  return msgs
    .filter(m => m.status === 'done' || m.status === 'aborted')
    .map(m => ({ role: m.role, content: textOf(m) }))
    .filter(m => m.content)
}

function httpErrorMessage(res: Response) {
  if (res.status === 429) {
    const seconds = Number(res.headers.get('Retry-After'))
    return seconds ? `Za dużo zapytań. Spróbuj ponownie za ${seconds} s.` : 'Za dużo zapytań. Spróbuj za chwilę.'
  }
  return 'Nie udało się połączyć z asystentem.'
}
