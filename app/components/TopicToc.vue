<script setup lang="ts">
import { onMounted, ref } from 'vue'

interface TocEntry { id: string; title: string; number?: string }
defineProps<{ toc: TocEntry[]; activeId: string | null }>()

// na desktopie spis jest zawsze rozwinięty, na telefonie domyślnie zwinięty
const open = ref(true)
onMounted(() => {
  if (matchMedia('(max-width: 960px)').matches) open.value = false
})
</script>

<template>
  <nav class="toc" aria-label="Spis treści">
    <details class="toc-details" :open="open" @toggle="open = ($event.target as HTMLDetailsElement).open">
      <summary>Spis treści</summary>
      <ol>
        <li v-for="entry in toc" :key="entry.id">
          <a :href="`#${entry.id}`" :aria-current="entry.id === activeId ? 'location' : undefined">
            <span v-if="entry.number" class="num">{{ entry.number }}</span>
            <span>{{ entry.title }}</span>
          </a>
        </li>
      </ol>
    </details>
    <p class="keys"><kbd>j</kbd> <kbd>k</kbd> następna / poprzednia sekcja</p>
  </nav>
</template>

<style scoped>
.toc {
  font-size: 0.86rem;
}
summary {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-subtle);
  margin-bottom: 0.6rem;
  cursor: pointer;
  list-style: none;
}
summary::-webkit-details-marker { display: none; }
ol {
  list-style: none;
  margin: 0;
  padding: 0;
  border-left: 1px solid var(--border);
}
a {
  display: flex;
  gap: 0.5rem;
  padding: 0.3rem 0.5rem 0.3rem 0.8rem;
  margin-left: -1px;
  border-left: 2px solid transparent;
  color: var(--text-muted);
  text-decoration: none;
  line-height: 1.35;
}
a:hover { color: var(--text); }
a[aria-current='location'] {
  color: var(--accent);
  border-left-color: var(--accent);
  font-weight: 600;
}
.num {
  flex: none;
  min-width: 1.3em;
  font-variant-numeric: tabular-nums;
  color: var(--text-subtle);
}
a[aria-current='location'] .num { color: inherit; }
.keys {
  margin: 1rem 0 0;
  font-size: 0.75rem;
  color: var(--text-subtle);
}

@media (max-width: 960px) {
  .toc-details {
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-elev);
    padding: 0.7rem 0.9rem;
  }
  summary { margin: 0; display: flex; justify-content: space-between; }
  summary::after { content: '▾'; font-size: 0.9rem; transition: rotate 0.15s; }
  .toc-details[open] summary::after { rotate: 180deg; }
  .toc-details[open] summary { margin-bottom: 0.6rem; }
  .keys { display: none; }
}
</style>
