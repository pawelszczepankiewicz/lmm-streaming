<script setup lang="ts">
import { DemoOptionsSchema, type DemoOptions } from '#shared/types/chat'
import type { Suggestion } from '~/components/chat/ChatSuggestedPrompts.vue'

useSeoMeta({
  title: 'Demo na żywo',
  description: 'Czat ze streamingiem SSE: widget w Vue, endpoint w Nitro, inspektor chunków i eventów, wstrzykiwane awarie.',
})

const SUGGESTIONS: Suggestion[] = [
  { id: 'buty', icon: '👟', label: 'Poleć buty do biegania do 400 zł', hint: 'narzędzie, status wyszukiwania, karty produktów' },
  { id: 'streaming', icon: '⚡', label: 'Jak działa streaming w tym demo?', hint: 'markdown i blok kodu w trakcie streamu' },
  { id: 'injection', icon: '🛡', label: 'Pokaż opis produktu z prompt injection', hint: 'sanityzacja HTML-a i blokada linków' },
]

const options = ref<DemoOptions>(DemoOptionsSchema.parse({}))
const endpoint = computed(() => `/api/chat?${new URLSearchParams(options.value)}`)

const inspector = useStreamInspector()
const { messages, isStreaming, toolStatus, error, send, stop, retry, reset } = useChat({
  endpoint,
  fetch: inspector.fetch,
})

function newConversation() {
  reset()
  inspector.reset()
}

// Linki ze stron tematów mogą ustawić demo, np. /demo?fault=error&ask=buty
const route = useRoute()
const router = useRouter()
onMounted(() => {
  const preset = DemoOptionsSchema.partial().safeParse(route.query)
  if (preset.success) options.value = { ...options.value, ...stripUndefined(preset.data) }
  const ask = SUGGESTIONS.find(s => s.id === route.query.ask)
  if (ask) {
    send(ask.label)
    router.replace({ query: { ...route.query, ask: undefined } })
  }
})

function stripUndefined<T extends object>(obj: T) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>
}
</script>

<template>
  <main id="main" class="demo">
    <div class="container-wide">
      <header class="head">
        <div>
          <p class="kicker">Demo na żywo</p>
          <h1>Czat ze streamingiem pod lupą</h1>
        </div>
        <p class="lead">
          Widget czyta odpowiedź z <code>POST /api/chat</code> jako stream SSE. Inspektor pokazuje,
          co dokładnie przychodzi z sieci: surowe chunki i eventy po parserze.
          <span class="honest">Model jest symulowany (bez kluczy API), transport jest prawdziwy. Ustawienia działają od następnego pytania.</span>
        </p>
      </header>

      <div class="toolbar">
        <DemoControls v-model="options" />
      </div>

      <div class="grid">
        <ChatPanel
          class="pane"
          :messages="messages"
          :is-streaming="isStreaming"
          :tool-status="toolStatus"
          :error="error"
          :suggestions="SUGGESTIONS"
          @send="send"
          @stop="stop"
          @retry="retry"
          @reset="newConversation"
        />
        <div class="pane card">
          <DemoInspector :chunks="inspector.chunks.value" :events="inspector.events.value" :stats="inspector.stats" />
        </div>
      </div>

      <section class="guide" aria-labelledby="guide-title">
        <h2 id="guide-title" class="section-title">Co warto sprawdzić</h2>
        <ol class="steps">
          <li>
            <strong>Losowe cięcie chunków</strong> i pytanie o streaming. W zakładce „Chunki” zobaczysz przecięte eventy
            i znaki <span class="bad">�</span>, a w czacie poprawny tekst.
            <NuxtLink to="/streaming#4-napisz-klienta-ktory-czyta-stream-z">Parser SSE →</NuxtLink>
          </li>
          <li>
            <strong>Tempo „wolno”</strong> i <kbd>Stop</kbd> w trakcie odpowiedzi. Zostaje to, co przyszło, a serwer przestaje generować.
            <NuxtLink to="/streaming#5-jak-przerwac-generowanie-przycisk-stop">AbortController →</NuxtLink>
          </li>
          <li>
            <strong>Błąd w połowie</strong> albo <strong>zerwane połączenie</strong>: częściowa odpowiedź, komunikat i „Ponów”.
            <NuxtLink to="/streaming#6-co-jesli-blad-wystapi-w-polowie">Błędy w streamie →</NuxtLink>
          </li>
          <li>
            <strong>Buty do biegania</strong>: status narzędzia zamiast ciszy, potem karty produktów z danych sklepu.
            <NuxtLink to="/interfejs-czatu#8-jak-wyswietlic-produkty-z-odpowiedzi-modelu">Generative UI →</NuxtLink>
          </li>
          <li>
            <strong>Prompt injection</strong>: złośliwy <code>&lt;img onerror&gt;</code> i obcy link w surowym evencie, a w czacie wersja po sanityzacji.
            <NuxtLink to="/interfejs-czatu#4-jak-bezpiecznie-renderowac-markdown-ktory-dopiero">Bezpieczny markdown →</NuxtLink>
          </li>
          <li>
            Przewiń rozmowę w górę w trakcie odpowiedzi: auto-scroll nie wyrywa z miejsca, pojawia się „↓ Nowe wiadomości”.
            <NuxtLink to="/interfejs-czatu#5-jak-zrobic-auto-scroll-ktory-nie-przeszkadza">Auto-scroll →</NuxtLink>
          </li>
        </ol>
      </section>
    </div>
  </main>
</template>

<style scoped>
.demo {
  padding-top: clamp(1.25rem, 3vw, 2rem);
}
.head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: end;
  gap: 0.5rem 2.5rem;
  margin-bottom: 1.25rem;
}
.head h1 {
  font-size: clamp(1.7rem, 3vw, 2.3rem);
}
.head .lead {
  margin: 0;
  max-width: 46rem;
  font-size: 0.98rem;
  line-height: 1.55;
}
.head .lead code {
  font-family: var(--font-mono);
  font-size: 0.88em;
}
.honest {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.88rem;
  color: var(--text-subtle);
}
.toolbar {
  margin-bottom: 1rem;
  padding: 0.8rem 1.1rem 0.6rem;
  background: var(--bg-elev);
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 4px);
}
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1rem;
  align-items: stretch;
}
.pane {
  height: min(44rem, calc(100dvh - var(--header-h) - 1.5rem));
  min-height: 30rem;
}
.card {
  display: flex;
  flex-direction: column;
  padding: 1rem 1.1rem;
  background: var(--bg-elev);
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 6px);
}
.guide {
  margin-top: 3.5rem;
  max-width: 52rem;
}
.steps {
  margin: 1rem 0 0;
  padding-left: 1.3rem;
  display: grid;
  gap: 0.7rem;
  line-height: 1.6;
}
.steps a {
  white-space: nowrap;
  font-weight: 600;
  text-decoration: none;
  margin-left: 0.25rem;
}
.steps code {
  font-family: var(--font-mono);
  font-size: 0.88em;
}
.bad {
  color: #fff;
  background: var(--danger);
  border-radius: 3px;
  padding: 0 2px;
  font-family: var(--font-mono);
}

@media (max-width: 1100px) {
  .head { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 960px) {
  .grid { grid-template-columns: minmax(0, 1fr); }
  .pane { height: min(40rem, calc(100dvh - var(--header-h) - 1.5rem)); }
  .card { height: auto; min-height: 0; }
}
</style>
