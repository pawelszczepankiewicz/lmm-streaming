import { describe, expect, it } from 'vitest'
import { readSSE, type SSEEvent } from '../shared/utils/readSSE'

const encoder = new TextEncoder()

/** Odpowiedź, której body przychodzi dokładnie w podanych kawałkach. */
function responseOf(...chunks: (string | Uint8Array)[]) {
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      for (const chunk of chunks) c.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk)
      c.close()
    },
  })
  return new Response(stream)
}

async function collect(res: Response) {
  const events: SSEEvent[] = []
  for await (const e of readSSE(res)) events.push(e)
  return events
}

describe('readSSE', () => {
  it('czyta pojedynczy event', async () => {
    const events = await collect(responseOf('data: {"type":"done"}\n\n'))
    expect(events).toEqual([{ event: 'message', data: '{"type":"done"}', id: undefined }])
  })

  it('skleja event podzielony na kilka chunków', async () => {
    const events = await collect(responseOf('da', 'ta: {"text":"Cze', 'ść"}\n', '\n'))
    expect(events.map(e => JSON.parse(e.data).text)).toEqual(['Cześć'])
  })

  it('rozdziela kilka eventów z jednego chunka, a resztę zostawia na później', async () => {
    const events = await collect(responseOf('data: 1\n\ndata: 2\n\ndata: ', '3\n\n'))
    expect(events.map(e => e.data)).toEqual(['1', '2', '3'])
  })

  // #region utf8
  it('skleja polski znak przecięty między chunkami', async () => {
    const bytes = new TextEncoder().encode('data: {"text":"żółw"}\n\n')
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(bytes.slice(0, 16))   // bajt 15 to pierwsza połowa „ż”
        c.enqueue(bytes.slice(16))
        c.close()
      },
    })
    const events: SSEEvent[] = []
    for await (const e of readSSE(new Response(stream))) events.push(e)
    expect(JSON.parse(events[0]!.data).text).toBe('żółw')
  })
  // #endregion

  it('przetrwa cięcie bajt po bajcie', async () => {
    const bytes = encoder.encode('data: {"text":"Łódź"}\n\ndata: {"text":"€ i ą"}\n\n')
    const chunks = Array.from(bytes, b => Uint8Array.of(b))
    const events = await collect(responseOf(...chunks))
    expect(events.map(e => JSON.parse(e.data).text)).toEqual(['Łódź', '€ i ą'])
  })

  it('obsługuje CRLF, także przecięte między chunkami', async () => {
    const events = await collect(responseOf('data: a\r\n\r', '\ndata: b\r\n\r\n'))
    expect(events.map(e => e.data)).toEqual(['a', 'b'])
  })

  it('pomija komentarze (heartbeat) i czyta pola event, id oraz wielolinijkowe data', async () => {
    const events = await collect(responseOf(': ping\n\nevent: status\nid: 7\ndata: linia 1\ndata: linia 2\n\n'))
    expect(events).toEqual([{ event: 'status', id: '7', data: 'linia 1\nlinia 2' }])
  })

  it('zamyka połączenie, gdy konsument przerwie pętlę', async () => {
    let cancelled = false
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(encoder.encode('data: 1\n\ndata: 2\n\n'))  // bez close(): stream „trwa”
      },
      cancel() {
        cancelled = true
      },
    })
    for await (const _ of readSSE(new Response(stream))) break
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(cancelled).toBe(true)
  })
})
