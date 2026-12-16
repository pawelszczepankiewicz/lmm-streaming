<script setup lang="ts">
import { TOPICS, findTopic } from '#shared/topics'

definePageMeta({
  validate: route => Boolean(findTopic(String(route.params.slug))),
})

const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { data: topic } = await useFetch(() => `/api/topics/${slug.value}`)
if (!topic.value) throw createError({ statusCode: 404, statusMessage: 'Nie ma takiego tematu' })

useSeoMeta({
  title: () => topic.value?.title,
  description: () => topic.value?.lead,
})

const ids = computed(() => topic.value?.toc.map(entry => entry.id) ?? [])
const activeId = useScrollSpy(ids)
useSectionKeys(ids, activeId)

const other = computed(() => TOPICS.find(t => t.slug !== slug.value)!)
const otherIsNext = computed(() => other.value.number > (topic.value?.number ?? ''))
</script>

<template>
  <main v-if="topic" id="main" class="topic">
    <div class="container layout">
      <header class="head">
        <p class="kicker">Temat {{ topic.number }}</p>
        <h1>{{ topic.title }}</h1>
        <p class="lead">{{ topic.lead }}</p>
        <div class="head-actions">
          <NuxtLink to="/demo" class="btn primary">▶ Zobacz w demo</NuxtLink>
          <NuxtLink :to="`/${other.slug}`" class="btn">
            {{ otherIsNext ? `${other.short} →` : `← ${other.short}` }}
          </NuxtLink>
          <span class="meta">{{ topic.toc.length }} sekcji</span>
        </div>
      </header>

      <aside class="toc-col">
        <div class="toc-sticky">
          <TopicToc :toc="topic.toc" :active-id="activeId" />
        </div>
      </aside>

      <article class="main-col">
        <div v-if="slug === 'streaming'" class="diagram">
          <ArchitectureDiagram />
        </div>

        <TopicArticle :html="topic.html" />

        <nav class="next" aria-label="Pozostałe strony">
          <NuxtLink :to="`/${other.slug}`" class="next-card">
            <span class="next-kicker">{{ otherIsNext ? 'Następny' : 'Poprzedni' }} temat · {{ other.number }}</span>
            <span class="next-title">{{ other.title }} →</span>
            <span class="next-lead">{{ other.lead }}</span>
          </NuxtLink>
          <NuxtLink to="/demo" class="next-card is-demo">
            <span class="next-kicker">Sprawdź w praktyce</span>
            <span class="next-title">Demo na żywo →</span>
            <span class="next-lead">Czat ze streamingiem, inspektor chunków i eventów, wstrzykiwane awarie.</span>
          </NuxtLink>
        </nav>
      </article>
    </div>
  </main>
</template>

<style scoped>
.topic {
  padding-top: clamp(2rem, 5vw, 3.5rem);
}
.layout {
  display: grid;
  grid-template-columns: 15.5rem minmax(0, 1fr);
  grid-template-areas:
    'toc head'
    'toc body';
  column-gap: clamp(2rem, 4vw, 4rem);
}
.head { grid-area: head; max-width: 48rem; }
.toc-col { grid-area: toc; }
.toc-sticky {
  position: sticky;
  top: calc(var(--header-h) + 1.5rem);
  max-height: calc(100dvh - var(--header-h) - 3rem);
  overflow-y: auto;
  padding-right: 0.25rem;
}
.main-col {
  grid-area: body;
  max-width: 48rem;
  min-width: 0;
}
.head {
  margin-bottom: 2.5rem;
}
.head-actions {
  margin-top: 1.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}
.meta {
  font-size: 0.85rem;
  color: var(--text-subtle);
  margin-left: 0.3rem;
}
.diagram {
  margin: 0 0 3rem;
}
.next {
  margin-top: 4rem;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}
.next-card {
  display: grid;
  gap: 0.35rem;
  padding: 1.2rem 1.3rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-elev);
  color: var(--text);
  text-decoration: none;
  transition: border-color 0.15s, transform 0.15s;
}
.next-card:hover {
  border-color: color-mix(in oklab, var(--accent) 50%, var(--border));
}
.next-card.is-demo {
  background: var(--accent-soft);
  border-color: color-mix(in oklab, var(--accent) 25%, transparent);
}
.next-kicker {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-subtle);
}
.next-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--accent);
}
.next-lead {
  font-size: 0.88rem;
  line-height: 1.5;
  color: var(--text-muted);
}

@media (max-width: 960px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'head' 'toc' 'body';
  }
  .head { margin-bottom: 1.5rem; }
  .toc-col { margin-bottom: 2rem; }
  .toc-sticky { position: static; max-height: none; overflow: visible; }
  .main-col { max-width: none; }
}
@media (max-width: 640px) {
  .next { grid-template-columns: 1fr; }
}
</style>
