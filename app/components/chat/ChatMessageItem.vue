<script setup lang="ts">
import { ref } from 'vue'
import type { ChatMessage, ProductCard } from '#shared/types/chat'
import { textOf } from '~/composables/useChat'

const props = defineProps<{ message: ChatMessage; error?: string | null }>()
const emit = defineEmits<{ retry: []; add: [product: ProductCard] }>()

const feedback = ref<'up' | 'down' | null>(null)
const copied = ref(false)

async function copy() {
  try {
    await navigator.clipboard.writeText(textOf(props.message))
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {}
}
</script>

<template>
  <li class="msg" :class="[message.role, `is-${message.status}`]">
    <span class="visually-hidden">{{ message.role === 'user' ? 'Ty:' : 'Asystent:' }}</span>

    <p v-if="message.role === 'user'" class="bubble">{{ textOf(message) }}</p>

    <div v-else-if="message.parts.length" class="bubble">
      <!-- #region parts -->
      <template v-for="(part, i) in message.parts" :key="i">
        <ChatMarkdown
          v-if="part.type === 'text'"
          :text="part.text"
          :streaming="message.status === 'streaming' && i === message.parts.length - 1"
        />
        <ChatProductCarousel v-else-if="part.type === 'products'" :items="part.items" @add="emit('add', $event)" />
      </template>
      <!-- #endregion -->
    </div>

    <template v-if="message.role === 'assistant'">
      <p v-if="message.status === 'aborted'" class="meta">
        <span aria-hidden="true">■</span> Zatrzymano. Zostaje to, co przyszło przed przerwaniem.
      </p>

      <div v-else-if="message.status === 'error'" class="error" role="alert">
        <span><span aria-hidden="true">⚠</span> {{ error ?? 'Coś poszło nie tak.' }}</span>
        <button type="button" class="btn-small" @click="emit('retry')">Ponów</button>
      </div>

      <template v-else-if="message.status === 'done'">
        <p v-if="message.stopReason === 'max_tokens'" class="meta warn">
          <span aria-hidden="true">✂</span> Odpowiedź ucięta: model osiągnął limit tokenów.
        </p>
        <div class="actions" role="group" aria-label="Akcje wiadomości">
          <button type="button" class="action" @click="copy">{{ copied ? 'Skopiowano' : 'Kopiuj' }}</button>
          <button
            type="button"
            class="action"
            :aria-pressed="feedback === 'up'"
            aria-label="Dobra odpowiedź"
            @click="feedback = feedback === 'up' ? null : 'up'"
          >
            👍
          </button>
          <button
            type="button"
            class="action"
            :aria-pressed="feedback === 'down'"
            aria-label="Słaba odpowiedź"
            @click="feedback = feedback === 'down' ? null : 'down'"
          >
            👎
          </button>
          <span v-if="feedback" class="thanks" role="status">Dzięki za ocenę</span>
        </div>
      </template>
    </template>
  </li>
</template>

<style scoped>
.msg {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin-bottom: 0.9rem;
}
.msg.user {
  align-items: flex-end;
}
.bubble {
  max-width: 100%;
  margin: 0;
  padding: 0.65rem 0.9rem;
  border-radius: 1rem 1rem 1rem 0.35rem;
  background: var(--bubble-assistant);
  border: 1px solid var(--border);
  line-height: 1.55;
}
.user .bubble {
  max-width: 85%;
  border-radius: 1rem 1rem 0.35rem 1rem;
  background: var(--accent);
  border-color: transparent;
  color: var(--on-accent);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.meta {
  margin: 0.35rem 0 0 0.2rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}
.meta.warn { color: var(--warn); }
.error {
  margin-top: 0.4rem;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  font-size: 0.85rem;
  color: var(--danger);
  background: color-mix(in oklab, var(--danger) 9%, transparent);
  border: 1px solid color-mix(in oklab, var(--danger) 35%, transparent);
  border-radius: var(--radius-sm);
  padding: 0.4rem 0.4rem 0.4rem 0.7rem;
}
.btn-small {
  font: inherit;
  font-weight: 600;
  font-size: 0.8rem;
  padding: 0.25rem 0.7rem;
  border-radius: 6px;
  border: 1px solid currentColor;
  background: var(--bg-elev);
  color: inherit;
  cursor: pointer;
}
.actions {
  margin-top: 0.3rem;
  display: flex;
  align-items: center;
  gap: 0.15rem;
}
.action {
  font: inherit;
  font-size: 0.78rem;
  color: var(--text-muted);
  background: none;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 0.15rem 0.45rem;
  cursor: pointer;
}
.action:hover { background: var(--bg-sunken); color: var(--text); }
.action[aria-pressed='true'] {
  background: var(--accent-soft);
  border-color: color-mix(in oklab, var(--accent) 35%, transparent);
}
.thanks {
  font-size: 0.75rem;
  color: var(--text-subtle);
  margin-left: 0.3rem;
}
</style>
