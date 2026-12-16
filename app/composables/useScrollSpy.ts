import { onBeforeUnmount, onMounted, ref, toValue, type MaybeRefOrGetter } from 'vue'

const OFFSET = 120 // wysokość przyklejonego nagłówka + margines

/** Zwraca id sekcji, którą użytkownik właśnie czyta. */
export function useScrollSpy(ids: MaybeRefOrGetter<string[]>) {
  const activeId = ref<string | null>(null)
  let frame = 0

  function update() {
    frame = 0
    const list = toValue(ids)
    let current: string | null = list[0] ?? null
    for (const id of list) {
      const el = document.getElementById(id)
      if (el && el.getBoundingClientRect().top <= OFFSET) current = id
      else break
    }
    // na samym dole strony podświetl ostatnią sekcję, nawet jeśli jest krótka
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = list.at(-1) ?? current
    activeId.value = current
  }

  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update)
  }

  onMounted(() => {
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onScroll)
  })

  return activeId
}

/** Skróty j / k: następna / poprzednia sekcja. Przydatne przy prezentowaniu. */
export function useSectionKeys(ids: MaybeRefOrGetter<string[]>, activeId: { value: string | null }) {
  // przy szybkim „j j” płynne przewijanie jeszcze trwa, więc liczymy od ostatniego celu
  let last = { index: -1, at: 0 }

  function onKey(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const target = e.target as HTMLElement | null
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
    if (e.key !== 'j' && e.key !== 'k') return

    const list = toValue(ids)
    const recent = performance.now() - last.at < 1000
    const index = recent ? last.index : activeId.value ? list.indexOf(activeId.value) : -1
    const atTop = !recent && window.scrollY < 200 && e.key === 'j' && index <= 0
    const next = atTop ? 0 : Math.min(Math.max(index + (e.key === 'j' ? 1 : -1), 0), list.length - 1)
    last = { index: next, at: performance.now() }
    const el = document.getElementById(list[next]!)
    if (!el) return
    e.preventDefault()
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
    history.replaceState(history.state, '', `#${el.id}`)
  }

  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
}
