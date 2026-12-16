<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'

const props = defineProps<{ streaming: boolean }>()
const emit = defineEmits<{ send: [text: string]; stop: [] }>()
const draft = defineModel<string>({ default: '' })
const textarea = useTemplateRef<HTMLTextAreaElement>('textarea')

// #region keys
function submit() {
  const text = draft.value.trim()
  if (!text || props.streaming) return
  emit('send', text)
  draft.value = ''
  textarea.value?.focus()                     // po wysłaniu focus zostaje w polu
}

function onEnter(e: KeyboardEvent) {
  if (e.shiftKey || e.isComposing) return     // Shift+Enter = nowa linia; isComposing = trwa wpisywanie IME
  e.preventDefault()
  submit()
}
// #endregion

// Jeden przycisk zmienia się z „Wyślij” w „Stop”, więc focus z klawiatury nie ucieka
function onButton(e: MouseEvent) {
  if (!props.streaming) return
  e.preventDefault()
  emit('stop')
}

// Auto-wysokość: CSS field-sizing: content, a w starszych przeglądarkach JS
let supportsFieldSizing = true
onMounted(() => (supportsFieldSizing = CSS.supports('field-sizing', 'content')))
function autosize() {
  const el = textarea.value
  if (supportsFieldSizing || !el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

defineExpose({ focus: () => textarea.value?.focus() })
</script>

<template>
  <form class="composer" @submit.prevent="submit">
    <!-- #region textarea -->
    <textarea
      ref="textarea"
      v-model="draft"
      rows="1"
      maxlength="2000"
      enterkeyhint="send"
      placeholder="Zapytaj o produkt…"
      aria-label="Wiadomość do asystenta"
      @keydown.enter="onEnter"
      @input="autosize"
    />
    <!-- #endregion -->
    <button
      :type="streaming ? 'button' : 'submit'"
      class="send"
      :class="{ stop: streaming }"
      :disabled="!streaming && !draft.trim()"
      @click="onButton"
    >
      <span aria-hidden="true">{{ streaming ? '■' : '↑' }}</span>
      {{ streaming ? 'Stop' : 'Wyślij' }}
    </button>
  </form>
</template>

<style scoped>
.composer {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  padding: 0.75rem;
  border-top: 1px solid var(--border);
  background: var(--bg-elev);
}
textarea {
  flex: 1;
  field-sizing: content;
  min-height: 2.75rem;
  max-height: 10rem;
  resize: none;
  font: inherit;
  font-size: 16px; /* poniżej 16px iOS Safari przybliża stronę */
  line-height: 1.4;
  color: var(--text);
  background: var(--bg);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  padding: 0.65rem 0.8rem;
}
textarea:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 0;
  border-color: transparent;
}
.send {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  height: 2.75rem;
  padding: 0 1rem;
  font: inherit;
  font-weight: 650;
  border-radius: var(--radius);
  border: 1px solid var(--accent);
  background: var(--accent);
  color: var(--on-accent);
  cursor: pointer;
}
.send:hover:not(:disabled) { background: var(--accent-strong); }
.send:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.send.stop {
  background: var(--bg-elev);
  color: var(--danger);
  border-color: color-mix(in oklab, var(--danger) 55%, transparent);
}
.send.stop:hover { background: color-mix(in oklab, var(--danger) 9%, var(--bg-elev)); }
</style>
