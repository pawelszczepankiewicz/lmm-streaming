<script setup lang="ts">
import { ref, watch } from 'vue'
import type { ChatMessage, ProductCard } from '#shared/types/chat'
import { textOf } from '~/composables/useChat'
import type { Suggestion } from './ChatSuggestedPrompts.vue'

// Komponent prezentacyjny: stan i sieć są w useChat, tu tylko propsy i zdarzenia.
const props = defineProps<{
  messages: ChatMessage[]
  isStreaming: boolean
  toolStatus: string | null
  error: string | null
  suggestions: Suggestion[]
}>()
const emit = defineEmits<{ send: [text: string]; stop: []; retry: []; reset: [] }>()

// Czytnik ekranu nie dostaje każdego tokenu, tylko statusy i gotową odpowiedź
const announcement = ref('')
watch(() => props.toolStatus, (label) => {
  if (label) announcement.value = label
})
watch(
  () => {
    const last = props.messages.at(-1)
    return last ? `${last.id}:${last.status}` : ''
  },
  () => {
    const last = props.messages.at(-1)
    if (last?.role !== 'assistant') return
    if (last.status === 'done') announcement.value = `Asystent: ${textOf(last).slice(0, 400)}`
    if (last.status === 'aborted') announcement.value = 'Odpowiedź zatrzymana.'
  },
)

// Dodanie do koszyka robi użytkownik kliknięciem, nigdy model
const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | undefined
function addToCart(product: ProductCard) {
  toast.value = `Dodano „${product.name}” do koszyka (demo).`
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 2500)
}
</script>

<template>
  <section class="panel" aria-labelledby="chat-title">
    <header class="head">
      <span class="avatar" aria-hidden="true">✦</span>
      <div class="who">
        <h2 id="chat-title" class="title">Asystent zakupowy</h2>
        <p class="subtitle">
          <span class="dot" :class="{ live: isStreaming }" aria-hidden="true" />
          {{ isStreaming ? 'odpowiada…' : 'symulowany model · prawdziwy stream' }}
        </p>
      </div>
      <button type="button" class="new" :disabled="!messages.length" @click="emit('reset')">
        Nowa rozmowa
      </button>
    </header>

    <ChatMessageList
      :messages="messages"
      :is-streaming="isStreaming"
      :tool-status="toolStatus"
      :error="error"
      @retry="emit('retry')"
      @add="addToCart"
    >
      <template #empty>
        <ChatSuggestedPrompts :suggestions="suggestions" @pick="emit('send', $event.label)" />
      </template>
    </ChatMessageList>

    <Transition name="toast">
      <p v-if="toast" class="toast">{{ toast }}</p>
    </Transition>

    <ChatComposer :streaming="isStreaming" @send="emit('send', $event)" @stop="emit('stop')" />

    <p class="visually-hidden" role="status">{{ announcement }}</p>
    <p class="visually-hidden" role="status">{{ toast }}</p>
  </section>
</template>

<style scoped>
.panel {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 6px);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}
.head {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.75rem 0.9rem;
  border-bottom: 1px solid var(--border);
  background: var(--bg-elev);
}
.avatar {
  display: grid;
  place-items: center;
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--accent), color-mix(in oklab, var(--accent) 50%, #ff7ab6));
  color: #fff;
  font-size: 1rem;
}
.who { flex: 1; min-width: 0; }
.title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 650;
}
.subtitle {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  color: var(--text-muted);
}
.dot {
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 50%;
  background: var(--ok);
}
.dot.live {
  background: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 25%, transparent);
}
.new {
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  padding: 0.35rem 0.7rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-strong);
  background: transparent;
  color: var(--text);
  cursor: pointer;
}
.new:hover:not(:disabled) { background: var(--bg-sunken); }
.new:disabled { opacity: 0.4; cursor: default; }
.toast {
  position: absolute;
  left: 50%;
  bottom: 5rem;
  translate: -50% 0;
  margin: 0;
  max-width: calc(100% - 2rem);
  padding: 0.5rem 0.9rem;
  font-size: 0.85rem;
  border-radius: var(--radius-sm);
  background: var(--text);
  color: var(--bg);
  box-shadow: var(--shadow-md);
}
.toast-enter-active,
.toast-leave-active { transition: opacity 0.2s, translate 0.2s; }
.toast-enter-from,
.toast-leave-to { opacity: 0; translate: -50% 6px; }
</style>
