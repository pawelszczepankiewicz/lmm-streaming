<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { ChatMessage, ProductCard } from '#shared/types/chat'

const props = defineProps<{
  messages: ChatMessage[]
  isStreaming: boolean
  toolStatus: string | null
  error: string | null
}>()
const emit = defineEmits<{ retry: []; add: [product: ProductCard] }>()

const scroller = useTemplateRef<HTMLElement>('scroller')
const content = useTemplateRef<HTMLElement>('content')

// #region autoscroll
// Przewijamy na dół tylko wtedy, gdy użytkownik już jest przy dole.
// Jeśli przewinął w górę, żeby coś doczytać, nie wyrywamy go z tego miejsca.
const pinned = ref(true)

function onScroll() {
  const el = scroller.value!
  pinned.value = el.scrollHeight - el.scrollTop - el.clientHeight < 48
}

// ResizeObserver łapie każdą zmianę wysokości: nowe tokeny, obrazki, karty produktów
let ro: ResizeObserver | undefined
onMounted(() => {
  ro = new ResizeObserver(() => {
    if (pinned.value) scroller.value!.scrollTop = scroller.value!.scrollHeight
  })
  ro.observe(content.value!)
})
onBeforeUnmount(() => ro?.disconnect())

// własne pytanie zawsze przewija na dół
watch(() => props.messages.length, () => (pinned.value = true))

function scrollToBottom() {
  pinned.value = true
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' })
}
// #endregion

const waitingForFirstToken = computed(() => {
  const last = props.messages.at(-1)
  return last?.status === 'streaming' && last.parts.length === 0 && !props.toolStatus
})
</script>

<template>
  <div class="list">
    <div ref="scroller" class="scroller" @scroll.passive="onScroll">
      <div ref="content" class="content">
        <slot v-if="!messages.length" name="empty" />
        <div role="log" aria-label="Rozmowa z asystentem" :aria-busy="isStreaming">
          <ol class="messages">
            <ChatMessageItem
              v-for="(m, i) in messages"
              :key="m.id"
              :message="m"
              :error="i === messages.length - 1 ? error : null"
              @retry="emit('retry')"
              @add="emit('add', $event)"
            />
          </ol>
          <ChatToolStatus v-if="toolStatus" :label="toolStatus" />
          <ChatTypingIndicator v-else-if="waitingForFirstToken" />
        </div>
      </div>
    </div>
    <Transition name="fade">
      <button v-if="!pinned" type="button" class="jump" @click="scrollToBottom">
        ↓ {{ isStreaming ? 'Nowe wiadomości' : 'Na dół' }}
      </button>
    </Transition>
  </div>
</template>

<style scoped>
.list {
  position: relative;
  flex: 1;
  min-height: 0;
}
.scroller {
  height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.content {
  padding: 1rem 1rem 0.25rem;
}
.messages {
  list-style: none;
  margin: 0;
  padding: 0;
}
.jump {
  position: absolute;
  left: 50%;
  bottom: 0.75rem;
  translate: -50% 0;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  padding: 0.35rem 0.85rem;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg-elev);
  color: var(--text);
  box-shadow: var(--shadow-md);
  cursor: pointer;
}
.fade-enter-active,
.fade-leave-active { transition: opacity 0.15s; }
.fade-enter-from,
.fade-leave-to { opacity: 0; }
</style>
