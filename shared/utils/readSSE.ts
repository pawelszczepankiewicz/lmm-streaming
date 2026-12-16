export interface SSEEvent { event: string; data: string; id?: string }

export async function* readSSE(res: Response): AsyncGenerator<SSEEvent> {
  if (!res.body) throw new Error('Odpowiedź bez body')
  // TextDecoderStream poprawnie skleja znaki UTF-8 przecięte między chunkami
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer = (buffer + value).replace(/\r\n/g, '\n')
      let sep: number
      // w buforze może być kilka pełnych eventów, a na końcu kawałek następnego
      while ((sep = buffer.indexOf('\n\n')) !== -1) {
        const raw = buffer.slice(0, sep)
        buffer = buffer.slice(sep + 2)
        const evt = parseEvent(raw)
        if (evt) yield evt
      }
    }
  } finally {
    // gdy konsument przerwie pętlę (break), zamykamy połączenie
    reader.cancel().catch(() => {})
  }
}

function parseEvent(raw: string): SSEEvent | null {
  let event = 'message'
  let id: string | undefined
  const data: string[] = []
  for (const line of raw.split('\n')) {
    if (!line || line.startsWith(':')) continue        // pusta linia albo komentarz/heartbeat
    const colon = line.indexOf(':')
    const field = colon === -1 ? line : line.slice(0, colon)
    let value = colon === -1 ? '' : line.slice(colon + 1)
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'data') data.push(value)
    else if (field === 'event') event = value
    else if (field === 'id') id = value
  }
  return data.length ? { event, data: data.join('\n'), id } : null
}
