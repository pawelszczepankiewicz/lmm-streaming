<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { ChunkEntry, EventEntry, InspectorState } from '~/composables/useStreamInspector'

const props = defineProps<{
  chunks: ChunkEntry[]
  events: EventEntry[]
  stats: {
    state: InspectorState
    httpStatus: number
    ttft: number | null
    duration: number | null
    bytes: number
    replacementChars: number
  }
}>()

const tab = ref<'events' | 'chunks'>('events')
const LIMIT = 300

const STATE_LABEL: Record<InspectorState, string> = {
  idle: 'czeka na pytanie',
  waiting: 'czeka na odpowiedź',
  streaming: 'streamuje',
  done: 'zakończony',
  error: 'błąd',
  aborted: 'przerwany',
}

const visibleEvents = computed(() => props.events.slice(-LIMIT))
const visibleChunks = computed(() => props.chunks.slice(-LIMIT))

const ms = (value: number | null) =>
  value === null ? '–' : value < 1000 ? `${value} ms` : `${(value / 1000).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} s`

const bytes = computed(() =>
  props.stats.bytes < 1024 ? `${props.stats.bytes} B` : `${(props.stats.bytes / 1024).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} KB`,
)

/** Dzieli zdekodowany chunk na fragmenty, żeby pokazać \n i przecięte znaki UTF-8. */
function segments(text: string) {
  return text.split(/(\n|�)/).filter(Boolean).map(part => ({
    kind: part === '\n' ? 'nl' : part === '�' ? 'bad' : 'text',
    text: part,
  }))
}

// lista przewija się sama, dopóki użytkownik jest przy jej dole
const log = useTemplateRef<HTMLElement>('log')
watch(
  () => [props.events.length, props.chunks.length, tab.value],
  () => {
    const el = log.value
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40
    if (atBottom) nextTick(() => (el.scrollTop = el.scrollHeight))
  },
)
</script>

<template>
  <section class="inspector" aria-labelledby="inspector-title">
    <h2 id="inspector-title" class="side-title">Inspektor streamu</h2>

    <dl class="metrics">
      <div class="metric wide">
        <dt>Stan</dt>
        <dd>
          <span class="state" :class="`is-${stats.state}`">{{ STATE_LABEL[stats.state] }}</span>
          <span v-if="stats.httpStatus" class="http">HTTP {{ stats.httpStatus }}</span>
        </dd>
      </div>
      <div class="metric">
        <dt title="Time to first token">TTFT</dt>
        <dd>{{ ms(stats.ttft) }}</dd>
      </div>
      <div class="metric">
        <dt>Czas</dt>
        <dd>{{ ms(stats.duration) }}</dd>
      </div>
      <div class="metric">
        <dt>Chunki</dt>
        <dd>{{ chunks.length }}</dd>
      </div>
      <div class="metric">
        <dt>Eventy</dt>
        <dd>{{ events.length }}</dd>
      </div>
      <div class="metric">
        <dt>Bajty</dt>
        <dd>{{ bytes }}</dd>
      </div>
      <div class="metric">
        <dt title="Znaki zastępcze przy naiwnym dekodowaniu każdego chunka osobno">Znaki �</dt>
        <dd :class="{ bad: stats.replacementChars }">{{ stats.replacementChars }}</dd>
      </div>
    </dl>

    <div class="tabs" role="tablist" aria-label="Widok inspektora">
      <button
        id="tab-events"
        type="button"
        role="tab"
        :aria-selected="tab === 'events'"
        aria-controls="inspector-log"
        @click="tab = 'events'"
      >
        Eventy <span class="count">{{ events.length }}</span>
      </button>
      <button
        id="tab-chunks"
        type="button"
        role="tab"
        :aria-selected="tab === 'chunks'"
        aria-controls="inspector-log"
        @click="tab = 'chunks'"
      >
        Chunki <span class="count">{{ chunks.length }}</span>
      </button>
    </div>

    <p class="explain">
      <template v-if="tab === 'events'">
        Wynik <code>readSSE()</code>: kompletne eventy, niezależnie od tego, jak sieć pocięła bajty.
      </template>
      <template v-else>
        Surowe chunki, każdy zdekodowany <em>osobno</em>, bez <code>stream: true</code>.
        <span class="nl">↵</span> to nowa linia, <span class="bad-char">�</span> to znak UTF-8 przecięty między chunkami.
      </template>
    </p>

    <div
      id="inspector-log"
      ref="log"
      class="log"
      role="tabpanel"
      :aria-labelledby="tab === 'events' ? 'tab-events' : 'tab-chunks'"
      tabindex="0"
    >
      <p v-if="tab === 'events' && !events.length" class="placeholder">Zadaj pytanie, a tu pojawią się eventy.</p>
      <p v-if="tab === 'chunks' && !chunks.length" class="placeholder">Zadaj pytanie, a tu pojawią się chunki.</p>

      <ol v-if="tab === 'events'" class="rows">
        <li v-for="e in visibleEvents" :key="e.n" class="row">
          <span class="t">+{{ e.t }}</span>
          <span class="type" :class="`t-${e.type}`">{{ e.type }}</span>
          <code class="data">{{ e.data }}</code>
        </li>
      </ol>

      <ol v-else class="rows">
        <li v-for="c in visibleChunks" :key="c.n" class="row">
          <span class="t">+{{ c.t }}</span>
          <span class="size">{{ c.bytes }} B</span>
          <code class="data chunk">
            <template v-for="(s, i) in segments(c.naive)" :key="i">
              <span v-if="s.kind === 'nl'" class="nl">↵</span>
              <span v-else-if="s.kind === 'bad'" class="bad-char">�</span>
              <template v-else>{{ s.text }}</template>
            </template>
          </code>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.inspector {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  gap: 0.75rem;
}
.metrics {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  background: var(--border);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
}
.metric {
  background: var(--bg-elev);
  padding: 0.5rem 0.7rem;
}
.metric.wide {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
dt {
  font-size: 0.7rem;
  font-weight: 650;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--text-subtle);
}
dd {
  margin: 0.1rem 0 0;
  font-family: var(--font-mono);
  font-size: 0.95rem;
  font-variant-numeric: tabular-nums;
}
.metric.wide dd {
  margin: 0;
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
dd.bad { color: var(--danger); }
.state {
  font-family: var(--font-sans);
  font-size: 0.8rem;
  font-weight: 650;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: var(--bg-sunken);
  color: var(--text-muted);
}
.state.is-waiting,
.state.is-streaming { background: var(--accent-soft); color: var(--accent); }
.state.is-done { background: color-mix(in oklab, var(--ok) 14%, transparent); color: var(--ok); }
.state.is-error { background: color-mix(in oklab, var(--danger) 14%, transparent); color: var(--danger); }
.state.is-aborted { background: color-mix(in oklab, var(--warn) 16%, transparent); color: var(--warn); }
.http {
  font-size: 0.78rem;
  color: var(--text-muted);
}
.tabs {
  display: flex;
  gap: 0.25rem;
  border-bottom: 1px solid var(--border);
}
.tabs button {
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  padding: 0.45rem 0.7rem;
  margin-bottom: -1px;
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--text-muted);
  cursor: pointer;
}
.tabs button[aria-selected='true'] {
  color: var(--text);
  border-bottom-color: var(--accent);
}
.count {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  padding: 0 0.35rem;
  border-radius: 999px;
  background: var(--bg-sunken);
  color: var(--text-subtle);
}
.explain {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--text-muted);
}
.explain code {
  font-family: var(--font-mono);
  font-size: 0.9em;
}
.log {
  flex: 1;
  min-height: 14rem;
  overflow: auto;
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.4rem 0;
}
.placeholder {
  margin: 0;
  padding: 0.6rem 0.8rem;
  font-size: 0.85rem;
  color: var(--text-subtle);
}
.rows {
  list-style: none;
  margin: 0;
  padding: 0;
  font-family: var(--font-mono);
  font-size: 0.76rem;
  line-height: 1.5;
}
.row {
  display: grid;
  grid-template-columns: 3.4rem 5.8rem 1fr;
  gap: 0.5rem;
  align-items: baseline;
  padding: 0.12rem 0.8rem;
}
.row:hover { background: color-mix(in oklab, var(--accent) 6%, transparent); }
.t {
  color: var(--text-subtle);
  text-align: right;
}
.size {
  color: var(--text-muted);
}
.type {
  justify-self: start;
  font-size: 0.7rem;
  font-weight: 600;
  padding: 0 0.4rem;
  border-radius: 4px;
  background: var(--bg-sunken);
  color: var(--text-muted);
}
.t-text-delta { color: var(--accent); background: var(--accent-soft); }
.t-tool-status,
.t-products { color: var(--warn); background: color-mix(in oklab, var(--warn) 14%, transparent); }
.t-done { color: var(--ok); background: color-mix(in oklab, var(--ok) 14%, transparent); }
.t-error { color: var(--danger); background: color-mix(in oklab, var(--danger) 14%, transparent); }
.data {
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--text);
}
.chunk { white-space: pre-wrap; }
.nl {
  color: var(--text-subtle);
  font-size: 0.85em;
  margin-right: 1px;
}
.bad-char {
  color: #fff;
  background: var(--danger);
  border-radius: 3px;
  padding: 0 1px;
}
</style>
