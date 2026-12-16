<!-- #region component -->
<script setup lang="ts">
import { computed } from 'vue'
import { marked } from 'marked'
import { sanitizeHtml } from '~/utils/sanitizeHtml'

const props = defineProps<{ text: string; streaming?: boolean }>()
const FENCE = '`'.repeat(3)

const rendered = computed(() => {
  let src = props.text
  // nieparzysta liczba ``` oznacza, że blok kodu jest jeszcze otwarty
  if (props.streaming && src.split(FENCE).length % 2 === 0) src += `\n${FENCE}`
  // DOMPurify potrzebuje DOM-u, a wiadomości i tak powstają dopiero w przeglądarce
  if (import.meta.server) return { html: '', removed: 0 }
  // zawsze sanityzujemy: model może zwrócić złośliwy HTML (np. przez prompt injection)
  return sanitizeHtml(marked.parse(src, { async: false }))
})
</script>

<template>
  <div class="chat-markdown">
    <div class="markdown" :class="{ 'is-streaming': streaming }" v-html="rendered.html" />
    <p v-if="rendered.removed" class="sanitized">
      <span aria-hidden="true">🛡</span>
      Usunięto niebezpieczną treść z odpowiedzi ({{ rendered.removed }})
    </p>
  </div>
</template>
<!-- #endregion -->

<style scoped>
.markdown {
  overflow-wrap: anywhere;
}
.markdown > :deep(:first-child) { margin-top: 0; }
.markdown > :deep(:last-child) { margin-bottom: 0; }
.markdown :deep(p),
.markdown :deep(ul),
.markdown :deep(ol),
.markdown :deep(blockquote),
.markdown :deep(pre) {
  margin: 0 0 0.7em;
}
.markdown :deep(ul),
.markdown :deep(ol) {
  padding-left: 1.3em;
}
.markdown :deep(li + li) { margin-top: 0.2em; }
.markdown :deep(code) {
  font-family: var(--font-mono);
  font-size: 0.88em;
  background: var(--bg-sunken);
  border: 1px solid var(--border);
  border-radius: 5px;
  padding: 0.05em 0.35em;
}
.markdown :deep(pre) {
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 0.75em 0.9em;
  overflow-x: auto;
  font-size: 0.85em;
  line-height: 1.55;
}
.markdown :deep(pre code) {
  background: none;
  border: 0;
  padding: 0;
  font-size: inherit;
}
.markdown :deep(blockquote) {
  border-left: 3px solid var(--border-strong);
  padding: 0.1em 0 0.1em 0.8em;
  color: var(--text-muted);
}
.markdown :deep(a[href]) {
  color: var(--accent);
}
/* link bez href (zablokowany) wygląda jak zwykły tekst */
.markdown :deep(a:not([href])) {
  color: inherit;
  text-decoration: line-through;
  text-decoration-color: var(--danger);
}

/* kursor na końcu spływającego tekstu */
.markdown.is-streaming > :deep(:last-child:not(ul, ol, pre)::after),
.markdown.is-streaming > :deep(:is(ul, ol):last-child > li:last-child::after) {
  content: '';
  display: inline-block;
  width: 0.5em;
  height: 1.05em;
  margin-left: 2px;
  vertical-align: text-bottom;
  background: var(--accent);
  border-radius: 1px;
  animation: blink 1s steps(2, start) infinite;
}
@keyframes blink { to { visibility: hidden; } }
@media (prefers-reduced-motion: reduce) {
  .markdown.is-streaming :deep(*::after) { animation: none !important; }
}

.sanitized {
  margin: 0.6em 0 0;
  display: inline-flex;
  gap: 0.4em;
  align-items: center;
  font-size: 0.8rem;
  color: var(--ok);
  background: color-mix(in oklab, var(--ok) 10%, transparent);
  border: 1px solid color-mix(in oklab, var(--ok) 30%, transparent);
  border-radius: 999px;
  padding: 0.15em 0.7em;
}
</style>
