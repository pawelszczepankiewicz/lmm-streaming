import { effectScope } from 'vue'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { textOf, useChat } from '../app/composables/useChat'

beforeAll(() => {
  // w Node nie ma requestAnimationFrame: wystarczy setTimeout
  globalThis.requestAnimationFrame ??= (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 0) as unknown as number
  globalThis.cancelAnimationFrame ??= (id: number) => clearTimeout(id)
})

const encoder = new TextEncoder()
const sse = (payload: object) => encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)

// #region mock-stream
/** Udawany fetch: odpowiada streamem SSE z podanych eventów i reaguje na abort jak prawdziwy. */
function streamingFetch(events: object[], { hang = false } = {}) {
  return vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        for (const e of events) c.enqueue(sse(e))
        if (!hang) c.close()
        init?.signal?.addEventListener('abort', () => c.error(new DOMException('Aborted', 'AbortError')))
      },
    })
    return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
  })
}
// #endregion

function setup(fetch: typeof globalThis.fetch) {
  const scope = effectScope()
  const chat = scope.run(() => useChat({ fetch }))!
  return { chat, scope }
}

const product = { id: 'p1', name: 'Aero Run 2', price: 349, currency: 'PLN', inStock: true, tagline: 'Lekki', hue: 210 }

describe('useChat', () => {
  it('składa odpowiedź z eventów i kończy statusem done', async () => {
    const fetch = streamingFetch([
      { type: 'text-delta', text: 'Cześć' },
      { type: 'text-delta', text: ', świecie' },
      { type: 'done', stopReason: 'end_turn' },
    ])
    const { chat } = setup(fetch)
    await chat.send('  Hej  ')

    const [user, assistant] = chat.messages.value
    expect(textOf(user!)).toBe('Hej')
    expect(assistant!.status).toBe('done')
    expect(textOf(assistant!)).toBe('Cześć, świecie')
    expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string)).toEqual({ messages: [{ role: 'user', content: 'Hej' }] })
  })

  it('przy evencie error zostawia częściową odpowiedź i ustawia komunikat', async () => {
    const { chat } = setup(streamingFetch([
      { type: 'text-delta', text: 'Początek' },
      { type: 'error', message: 'Model przestał odpowiadać.' },
    ]))
    await chat.send('Pytanie')

    const assistant = chat.messages.value[1]!
    expect(assistant.status).toBe('error')
    expect(textOf(assistant)).toBe('Początek')
    expect(chat.error.value).toBe('Model przestał odpowiadać.')
  })

  it('traktuje stream zakończony bez eventu done jako błąd', async () => {
    const { chat } = setup(streamingFetch([{ type: 'text-delta', text: 'Ucięte' }]))
    await chat.send('Pytanie')
    expect(chat.messages.value[1]!.status).toBe('error')
    expect(chat.error.value).toBe('Połączenie zostało przerwane.')
  })

  it('odróżnia przerwanie przez użytkownika od błędu', async () => {
    const { chat } = setup(streamingFetch([{ type: 'text-delta', text: 'Zaczynam' }], { hang: true }))
    const pending = chat.send('Pytanie')
    await vi.waitFor(() => expect(textOf(chat.messages.value[1]!)).toBe('Zaczynam'))
    expect(chat.isStreaming.value).toBe(true)

    chat.stop()
    await pending
    expect(chat.messages.value[1]!.status).toBe('aborted')
    expect(chat.error.value).toBeNull()
    expect(textOf(chat.messages.value[1]!)).toBe('Zaczynam')
  })

  it('zapisuje stopReason, np. max_tokens', async () => {
    const { chat } = setup(streamingFetch([{ type: 'text-delta', text: 'Długa…' }, { type: 'done', stopReason: 'max_tokens' }]))
    await chat.send('Pytanie')
    expect(chat.messages.value[1]!.stopReason).toBe('max_tokens')
  })

  it('waliduje dane produktów, zanim trafią do widoku', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { chat } = setup(streamingFetch([
      { type: 'products', items: [{ ...product, price: '349 zł' }] },   // zepsute dane
      { type: 'products', items: [product] },
      { type: 'done' },
    ]))
    await chat.send('Buty')

    const parts = chat.messages.value[1]!.parts
    expect(parts).toEqual([{ type: 'products', items: [product] }])
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })

  it('ignoruje nieznane typy eventów (kompatybilność w przód)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { chat } = setup(streamingFetch([
      { type: 'citation', url: 'https://example.com' },
      { type: 'text-delta', text: 'OK' },
      { type: 'done' },
    ]))
    await chat.send('Pytanie')
    expect(chat.messages.value[1]!.status).toBe('done')
    expect(warn).toHaveBeenCalledWith('Nieznany event', expect.objectContaining({ type: 'citation' }))
    warn.mockRestore()
  })

  it('pokazuje czytelny komunikat dla HTTP 429 z Retry-After', async () => {
    const fetch = vi.fn(async () => new Response('', { status: 429, headers: { 'Retry-After': '10' } }))
    const { chat } = setup(fetch)
    await chat.send('Pytanie')
    expect(chat.error.value).toBe('Za dużo zapytań. Spróbuj ponownie za 10 s.')
  })

  it('blokuje podwójne wysłanie w trakcie streamu', async () => {
    const fetch = streamingFetch([{ type: 'text-delta', text: '…' }], { hang: true })
    const { chat } = setup(fetch)
    const pending = chat.send('Raz')
    await chat.send('Dwa')
    expect(fetch).toHaveBeenCalledOnce()
    expect(chat.messages.value).toHaveLength(2)
    chat.stop()
    await pending
  })

  it('retry usuwa nieudaną odpowiedź i wysyła pytanie jeszcze raz', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementationOnce(streamingFetch([{ type: 'error', message: 'Błąd' }]))
      .mockImplementationOnce(streamingFetch([{ type: 'text-delta', text: 'Druga próba' }, { type: 'done' }]))
    const { chat } = setup(fetch)
    await chat.send('Pytanie')
    expect(chat.messages.value[1]!.status).toBe('error')

    chat.retry()
    await vi.waitFor(() => expect(chat.messages.value[1]?.status).toBe('done'))
    expect(chat.messages.value).toHaveLength(2)
    expect(textOf(chat.messages.value[1]!)).toBe('Druga próba')
  })

  it('przerywa stream, gdy komponent z czatem znika (onScopeDispose)', async () => {
    const { chat, scope } = setup(streamingFetch([{ type: 'text-delta', text: '…' }], { hang: true }))
    const pending = chat.send('Pytanie')
    await vi.waitFor(() => expect(chat.isStreaming.value).toBe(true))
    scope.stop()
    await pending
    expect(chat.messages.value[1]!.status).toBe('aborted')
  })
})
