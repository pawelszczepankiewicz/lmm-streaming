<script setup lang="ts">
import { TOPICS } from '#shared/topics'

useSeoMeta({
  description: 'Streaming odpowiedzi LLM i interfejs czatu w Nuxt: od tokenu w modelu do słowa na ekranie. Z działającym demo i inspektorem streamu.',
})

// spisy treści obu tematów (te same dane, co na stronach tematów)
const { data: tocs } = await useAsyncData('home-tocs', () =>
  Promise.all(TOPICS.map(t => $fetch(`/api/topics/${t.slug}`).then(r => r.toc))),
)

const FEATURES = [
  { icon: '⚡', title: 'Prawdziwy stream SSE', text: 'Endpoint Nitro wysyła text/event-stream z heartbeatem, a widget czyta go przez fetch i ReadableStream.' },
  { icon: '✂', title: 'Chunk to nie event', text: 'Losowe cięcie bajtów, także w środku polskich znaków. Parser i tak skleja poprawny tekst.' },
  { icon: '■', title: 'Stop, który oszczędza', text: 'AbortController w przeglądarce, a serwer przerywa generowanie, gdy klient się rozłączy.' },
  { icon: '⚠', title: 'Błędy w połowie streamu', text: 'Event error, zerwane połączenie, limit tokenów i HTTP 429 do wstrzyknięcia jednym kliknięciem.' },
  { icon: '👟', title: 'Narzędzia i karty produktów', text: 'Status narzędzia zamiast ciszy i karty z danych sklepu, nie z tekstu modelu.' },
  { icon: '🛡', title: 'Bezpieczny markdown', text: 'marked + DOMPurify, lista dozwolonych domen dla linków i domykanie bloków kodu w trakcie streamu.' },
]
</script>

<template>
  <main id="main">
    <section class="hero">
      <div class="container">
        <p class="kicker">Nuxt 4 · Vue 3 · TypeScript · SSE</p>
        <h1>Czat AI, który odpowiada na&nbsp;bieżąco</h1>
        <p class="lead">
          Streaming odpowiedzi LLM i interfejs czatu: od tokenu w modelu do słowa na ekranie.
          Dwa tematy, jedna ścieżka danych i działające demo, w którym widać każdy chunk i każdy event.
        </p>
        <div class="cta">
          <NuxtLink to="/demo" class="btn primary">▶ Uruchom demo</NuxtLink>
          <NuxtLink to="/streaming" class="btn">01 · Streaming</NuxtLink>
          <NuxtLink to="/interfejs-czatu" class="btn">02 · Interfejs czatu</NuxtLink>
        </div>
      </div>
    </section>

    <section class="container block" aria-labelledby="flow-title">
      <h2 id="flow-title" class="section-title">Droga jednej odpowiedzi</h2>
      <p class="section-lead">
        Przeglądarka nigdy nie rozmawia z modelem bezpośrednio. Backend waliduje, dokłada system prompt,
        trzyma klucze i przepisuje stream dostawcy na własny, prosty protokół eventów.
      </p>
      <ArchitectureDiagram />
    </section>

    <section class="container block" aria-labelledby="topics-title">
      <h2 id="topics-title" class="section-title">Tematy</h2>
      <div class="topics">
        <NuxtLink v-for="(topic, i) in TOPICS" :key="topic.slug" :to="`/${topic.slug}`" class="topic-card">
          <span class="topic-num">{{ topic.number }}</span>
          <h3 class="topic-title">{{ topic.title }}</h3>
          <p class="topic-lead">{{ topic.lead }}</p>
          <ol v-if="tocs?.[i]" class="topic-toc">
            <li v-for="entry in tocs[i]!.slice(0, 6)" :key="entry.id">{{ entry.title }}</li>
            <li v-if="tocs[i]!.length > 6" class="more">i {{ tocs[i]!.length - 6 }} więcej…</li>
          </ol>
          <span class="topic-go">Czytaj →</span>
        </NuxtLink>
      </div>
    </section>

    <section class="container block" aria-labelledby="demo-title">
      <div class="demo-head">
        <div>
          <h2 id="demo-title" class="section-title">Co pokazuje demo</h2>
          <p class="section-lead">
            Model jest symulowany, więc demo działa bez kluczy API i nic nie kosztuje.
            Cała reszta jest prawdziwa i da się ją zepsuć na żądanie.
          </p>
        </div>
        <NuxtLink to="/demo" class="btn primary">▶ Otwórz demo</NuxtLink>
      </div>
      <ul class="features">
        <li v-for="f in FEATURES" :key="f.title" class="feature">
          <span class="feature-icon" aria-hidden="true">{{ f.icon }}</span>
          <h3>{{ f.title }}</h3>
          <p>{{ f.text }}</p>
        </li>
      </ul>
    </section>

    <section class="container block" aria-labelledby="how-title">
      <h2 id="how-title" class="section-title">Jak to jest zbudowane</h2>
      <ul class="how">
        <li>
          <strong>Kod na stronach to kod, który działa.</strong>
          Bloki oznaczone „z repozytorium” są wczytywane z plików źródłowych podczas buildu, np. parser
          <code>readSSE</code> i composable <code>useChat</code>. Nie da się ich rozjechać z demo.
        </li>
        <li>
          <strong>Nuxt full-stack.</strong> Strony z treścią są prerenderowane (markdown → HTML z podświetlaniem Shiki na serwerze),
          a <code>/api/chat</code> działa jako funkcja serwerowa ze streamingiem.
        </li>
        <li>
          <strong>Jeden protokół eventów.</strong> Discriminated union w <code>shared/</code>, wspólna dla serwera i widgetu,
          z walidacją zod na wejściu endpointu i przed renderem kart produktów.
        </li>
        <li>
          <strong>Testy.</strong> Vitest: parser SSE (eventy przecięte między chunkami, polskie znaki, CRLF),
          <code>useChat</code> na zamockowanym streamie, sanityzacja HTML i cięcie chunków.
        </li>
        <li>
          <strong>Dostępność.</strong> <code>role="log"</code> z <code>aria-busy</code> w trakcie streamu, osobny region na gotową odpowiedź,
          obsługa klawiaturą, <code>prefers-reduced-motion</code>, jasny i ciemny motyw.
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.hero {
  padding: clamp(3rem, 9vw, 6.5rem) 0 clamp(2.5rem, 6vw, 4rem);
  background:
    radial-gradient(60rem 22rem at 12% -10%, color-mix(in oklab, var(--accent) 14%, transparent), transparent 70%),
    radial-gradient(40rem 18rem at 90% 0%, color-mix(in oklab, #ff7ab6 10%, transparent), transparent 70%);
}
.hero h1 {
  max-width: 18ch;
  font-size: clamp(2.3rem, 5.6vw, 4rem);
}
.hero .lead { max-width: 40rem; }
.cta {
  margin-top: 2rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}
.block {
  margin-top: clamp(3rem, 7vw, 5rem);
}
.topics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem;
}
.topic-card {
  display: flex;
  flex-direction: column;
  padding: 1.5rem;
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 6px);
  background: var(--bg-elev);
  color: var(--text);
  text-decoration: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.topic-card:hover {
  border-color: color-mix(in oklab, var(--accent) 50%, var(--border));
  box-shadow: var(--shadow-md);
}
.topic-num {
  font-family: var(--font-mono);
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--accent);
}
.topic-title {
  margin: 0.3rem 0 0.5rem;
  font-size: 1.35rem;
  letter-spacing: -0.015em;
}
.topic-lead {
  margin: 0 0 1rem;
  color: var(--text-muted);
  font-size: 0.95rem;
  line-height: 1.55;
}
.topic-toc {
  margin: 0 0 1.25rem;
  padding: 0.9rem 0 0;
  border-top: 1px solid var(--border);
  list-style: none;
  display: grid;
  gap: 0.3rem;
  font-size: 0.88rem;
  color: var(--text-muted);
  counter-reset: toc;
}
.topic-toc li { counter-increment: toc; }
.topic-toc li::before {
  content: counter(toc) '.';
  display: inline-block;
  min-width: 1.6em;
  color: var(--text-subtle);
  font-variant-numeric: tabular-nums;
}
.topic-toc li.more::before { content: ''; }
.topic-toc li.more { color: var(--text-subtle); }
.topic-go {
  margin-top: auto;
  font-weight: 650;
  color: var(--accent);
}
.demo-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}
.demo-head .section-lead { margin-bottom: 1.5rem; }
.demo-head .btn { margin-bottom: 1.5rem; }
.features {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}
.feature {
  padding: 1.2rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-elev);
}
.feature-icon {
  display: grid;
  place-items: center;
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent);
}
.feature h3 {
  margin: 0.8rem 0 0.3rem;
  font-size: 1rem;
}
.feature p {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.55;
  color: var(--text-muted);
}
.how {
  margin: 1rem 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.9rem;
  max-width: 52rem;
}
.how li {
  padding-left: 1.1rem;
  border-left: 3px solid var(--border);
  line-height: 1.6;
  color: var(--text-muted);
}
.how strong { color: var(--text); }
.how code {
  font-family: var(--font-mono);
  font-size: 0.86em;
  color: var(--text);
}

@media (max-width: 900px) {
  .features { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 680px) {
  .topics,
  .features { grid-template-columns: minmax(0, 1fr); }
}
</style>
