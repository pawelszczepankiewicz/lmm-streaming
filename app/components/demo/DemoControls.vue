<script setup lang="ts">
import { computed } from 'vue'
import type { DemoOptions } from '#shared/types/chat'

const model = defineModel<DemoOptions>({ required: true })

interface Option { value: string; label: string; hint: string }
interface Group { key: keyof DemoOptions; legend: string; options: Option[] }

const GROUPS: Group[] = [
  {
    key: 'speed',
    legend: 'Tempo modelu',
    options: [
      { value: 'fast', label: 'Szybko', hint: 'Pierwszy token po ok. 150 ms.' },
      { value: 'normal', label: 'Normalnie', hint: 'Pierwszy token po ok. 0,6 s.' },
      { value: 'slow', label: 'Wolno', hint: 'Długo do pierwszego tokenu: widać wskaźnik pisania.' },
    ],
  },
  {
    key: 'chunking',
    legend: 'Chunki z sieci',
    options: [
      { value: 'natural', label: 'Naturalne', hint: 'Jeden event SSE = jeden chunk.' },
      { value: 'random', label: 'Losowe cięcie', hint: 'Bajty cięte także w środku eventu i polskiego znaku.' },
    ],
  },
  {
    key: 'fault',
    legend: 'Awaria',
    options: [
      { value: 'none', label: 'Brak', hint: 'Odpowiedź kończy się eventem done.' },
      { value: 'error', label: 'Błąd w połowie', hint: 'Status 200 już poszedł, więc serwer wysyła event error w streamie.' },
      { value: 'drop', label: 'Zerwane połączenie', hint: 'Stream kończy się bez eventu done. Klient musi uznać to za błąd.' },
      { value: 'max-tokens', label: 'Limit tokenów', hint: 'done ze stopReason: max_tokens, czyli odpowiedź jest niepełna.' },
      { value: 'rate-limit', label: 'HTTP 429', hint: 'Błąd przed streamem, zwykłą odpowiedzią z nagłówkiem Retry-After.' },
    ],
  },
]

const hints = computed(() =>
  Object.fromEntries(GROUPS.map(g => [g.key, g.options.find(o => o.value === model.value[g.key])?.hint ?? ''])),
)

function select(key: keyof DemoOptions, value: string) {
  model.value = { ...model.value, [key]: value } as DemoOptions
}
</script>

<template>
  <section class="controls" aria-labelledby="controls-title">
    <h2 id="controls-title" class="visually-hidden">Ustawienia demo</h2>
    <fieldset v-for="group in GROUPS" :key="group.key" class="group">
      <legend>{{ group.legend }}</legend>
      <div class="segmented">
        <label v-for="option in group.options" :key="option.value" class="seg">
          <input
            type="radio"
            :name="group.key"
            :value="option.value"
            :checked="model[group.key] === option.value"
            @change="select(group.key, option.value)"
          >
          <span>{{ option.label }}</span>
        </label>
      </div>
      <p class="hint">{{ hints[group.key] }}</p>
    </fieldset>
  </section>
</template>

<style scoped>
.controls {
  display: grid;
  grid-template-columns: minmax(13rem, 0.9fr) minmax(13rem, 0.9fr) minmax(0, 2fr);
  gap: 0.25rem 1.75rem;
}
.group {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
@media (max-width: 1100px) {
  .controls { grid-template-columns: 1fr 1fr; }
  .group:last-of-type { grid-column: 1 / -1; }
}
@media (max-width: 560px) {
  .controls { grid-template-columns: minmax(0, 1fr); }
}
legend {
  padding: 0;
  margin-bottom: 0.4rem;
  font-size: 0.78rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-muted);
}
.segmented {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}
.seg {
  position: relative;
}
.seg input {
  position: absolute;
  opacity: 0;
  inset: 0;
  margin: 0;
  cursor: pointer;
}
.seg span {
  display: inline-block;
  font-size: 0.83rem;
  font-weight: 550;
  padding: 0.35rem 0.7rem;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg-elev);
  color: var(--text);
  transition: background 0.15s, border-color 0.15s;
}
.seg:hover span { border-color: color-mix(in oklab, var(--accent) 50%, var(--border-strong)); }
.seg input:checked + span {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on-accent);
}
.seg input:focus-visible + span {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.hint {
  margin: 0.4rem 0 0;
  min-height: 1.45em;
  font-size: 0.8rem;
  line-height: 1.45;
  color: var(--text-muted);
}
</style>
