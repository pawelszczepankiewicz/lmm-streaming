export type ChunkingMode = 'natural' | 'random'

/**
 * Zapisuje bajty SSE do streamu odpowiedzi.
 *
 * - `natural`: jeden event = jeden zapis (tak zwykle wygląda to lokalnie).
 * - `random`: udaje prawdziwą sieć. Tnie bajty w losowych miejscach, także
 *   w środku eventu i w środku wielobajtowego znaku UTF-8 („ł” to 2 bajty),
 *   a czasem skleja kilka eventów w jeden chunk. Parser po stronie klienta
 *   musi sobie z tym poradzić.
 */
export function createChunker(
  controller: ReadableStreamDefaultController<Uint8Array>,
  mode: ChunkingMode,
  random: () => number = Math.random,
) {
  let carry = new Uint8Array(0)
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1))

  async function write(bytes: Uint8Array) {
    if (mode === 'natural') {
      controller.enqueue(bytes)
      return
    }
    carry = concat(carry, bytes)

    // czasem nic nie wysyłamy: następny event dołączy do tego samego chunka
    if (random() < 0.3) return

    // czasem zostawiamy ogon na później: event zostanie przecięty między chunkami
    const keep = carry.length > 2 && random() < 0.5 ? int(1, Math.min(carry.length - 1, 12)) : 0
    let out = carry.slice(0, carry.length - keep)
    carry = carry.slice(carry.length - keep)

    while (out.length) {
      let n = int(1, 24)
      // celowo często tniemy tuż za pierwszym bajtem wielobajtowego znaku,
      // żeby efekt (i to, że parser sobie z nim radzi) był dobrze widoczny
      const lead = out.subarray(0, 24).findIndex(b => b >= 0xc0)
      if (lead !== -1 && random() < 0.6) n = lead + 1
      controller.enqueue(out.slice(0, n))
      out = out.slice(n)
      // osobne zapisy w odstępie kilku ms docierają do przeglądarki jako osobne chunki
      if (out.length) await new Promise(resolve => setTimeout(resolve, 4))
    }
  }

  /** Wysyła wszystko, co czeka w buforze (przed dłuższą pauzą i na końcu streamu). */
  function flush() {
    if (!carry.length) return
    controller.enqueue(carry)
    carry = new Uint8Array(0)
  }

  return { write, flush }
}

function concat(a: Uint8Array, b: Uint8Array) {
  const out = new Uint8Array(a.length + b.length)
  out.set(a, 0)
  out.set(b, a.length)
  return out
}
