import { reactive, shallowRef } from 'vue'
import { readSSE } from '#shared/utils/readSSE'

export interface ChunkEntry { n: number; t: number; bytes: number; naive: string }
export interface EventEntry { n: number; t: number; type: string; data: string; id?: string }
export type InspectorState = 'idle' | 'waiting' | 'streaming' | 'done' | 'error' | 'aborted'

/**
 * Inspektor streamu dla demo. Owija fetch: body odpowiedzi jest rozdzielane
 * (`tee()`), więc widget dostaje nietknięty stream, a inspektor czyta kopię.
 * Jedna kopia idzie jako surowe bajty (tak, jak pocięła je sieć), druga
 * przez ten sam parser `readSSE`, którego używa `useChat`.
 */
export function useStreamInspector() {
  const chunks = shallowRef<ChunkEntry[]>([])
  const events = shallowRef<EventEntry[]>([])
  const stats = reactive({
    state: 'idle' as InspectorState,
    httpStatus: 0,
    ttft: null as number | null,
    duration: null as number | null,
    bytes: 0,
    replacementChars: 0,
  })

  // tak jak w useChat: aktualizacje listy najwyżej raz na klatkę
  let pendingChunks: ChunkEntry[] = []
  let pendingEvents: EventEntry[] = []
  let frame = 0
  let runId = 0
  const flush = () => {
    frame = 0
    if (pendingChunks.length) chunks.value = chunks.value.concat(pendingChunks)
    if (pendingEvents.length) events.value = events.value.concat(pendingEvents)
    pendingChunks = []
    pendingEvents = []
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(flush)
  }

  function reset() {
    runId++
    cancelAnimationFrame(frame)
    frame = 0
    pendingChunks = []
    pendingEvents = []
    chunks.value = []
    events.value = []
    Object.assign(stats, { state: 'idle', httpStatus: 0, ttft: null, duration: null, bytes: 0, replacementChars: 0 })
  }

  const inspectedFetch: typeof globalThis.fetch = async (input, init) => {
    reset()
    const run = ++runId                                   // poprzedni stream nie nadpisze statystyk
    const live = () => run === runId
    const t0 = performance.now()
    const elapsed = () => Math.round(performance.now() - t0)
    const wasAborted = () => init?.signal?.aborted ?? false
    stats.state = 'waiting'

    let res: Response
    try {
      res = await globalThis.fetch(input, init)
    } catch (err) {
      stats.state = wasAborted() ? 'aborted' : 'error'
      throw err
    }
    stats.httpStatus = res.status
    if (!res.ok || !res.body) {
      stats.state = 'error'
      stats.duration = elapsed()
      return res
    }

    const [forApp, forInspector] = res.body.tee()
    const [raw, forParser] = forInspector.tee()

    // 1) surowe chunki: każdy dekodowany osobno, bez { stream: true }, czyli „naiwnie”
    const readRaw = async () => {
      const reader = raw.getReader()
      const naiveDecoder = new TextDecoder()
      let n = 0
      while (true) {
        const { value, done } = await reader.read()
        if (done || !live()) break
        if (stats.state === 'waiting') stats.state = 'streaming'
        const naive = naiveDecoder.decode(value)
        stats.bytes += value.byteLength
        stats.replacementChars += naive.split('\uFFFD').length - 1
        pendingChunks.push({ n: ++n, t: elapsed(), bytes: value.byteLength, naive })
        schedule()
      }
    }

    // 2) eventy po parserze; zwraca, czym zakończył się stream
    const readEvents = async () => {
      let n = 0
      let outcome: 'done' | 'error' | 'no-done' = 'no-done'
      for await (const evt of readSSE(new Response(forParser))) {
        if (!live()) break
        let type = evt.event
        try {
          type = (JSON.parse(evt.data) as { type?: string }).type ?? type
        } catch {}
        if (type === 'text-delta' && stats.ttft === null) stats.ttft = elapsed()
        if (type === 'done' || type === 'error') outcome = type
        pendingEvents.push({ n: ++n, t: elapsed(), type, data: evt.data, id: evt.id })
        schedule()
      }
      return outcome
    }

    void Promise.allSettled([readRaw(), readEvents()]).then(([rawResult, eventsResult]) => {
      if (!live()) return
      const ok = rawResult.status === 'fulfilled' && eventsResult.status === 'fulfilled' && eventsResult.value === 'done'
      stats.state = wasAborted() ? 'aborted' : ok ? 'done' : 'error'
      stats.duration = elapsed()
      schedule()
    })

    return new Response(forApp, { status: res.status, statusText: res.statusText, headers: res.headers })
  }

  return { chunks, events, stats, reset, fetch: inspectedFetch }
}
