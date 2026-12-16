import { describe, expect, it } from 'vitest'
import { createChunker } from '../server/utils/chunker'

/** Deterministyczny generator liczb losowych, żeby test był powtarzalny. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function fakeController() {
  const chunks: Uint8Array[] = []
  const controller = { enqueue: (chunk: Uint8Array) => chunks.push(chunk) } as unknown as ReadableStreamDefaultController<Uint8Array>
  return { chunks, controller }
}

const encoder = new TextEncoder()
const events = ['Zażółć', ' gęślą', ' jaźń', ': łódź', ' i ćma'].map(text =>
  encoder.encode(`data: ${JSON.stringify({ type: 'text-delta', text })}\n\n`),
)

describe('createChunker', () => {
  it('w trybie natural wysyła jeden event jako jeden chunk', async () => {
    const { chunks, controller } = fakeController()
    const out = createChunker(controller, 'natural')
    for (const e of events) await out.write(e)
    expect(chunks).toEqual(events)
  })

  it('w trybie random tnie bajty, ale nie gubi ani nie przestawia danych', async () => {
    const { chunks, controller } = fakeController()
    const out = createChunker(controller, 'random', seeded(42))
    for (const e of events) await out.write(e)
    out.flush()

    const joined = new TextDecoder().decode(Uint8Array.from(chunks.flatMap(c => [...c])))
    expect(joined).toBe(new TextDecoder().decode(Uint8Array.from(events.flatMap(e => [...e]))))
    expect(chunks.length).toBeGreaterThan(events.length)

    // przynajmniej jeden chunk zaczyna się w środku wielobajtowego znaku UTF-8 (bajt 10xxxxxx)
    expect(chunks.some(c => c.length > 0 && (c[0]! & 0b1100_0000) === 0b1000_0000)).toBe(true)
  })
})
