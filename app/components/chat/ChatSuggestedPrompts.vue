<script setup lang="ts">
export interface Suggestion { id: string; label: string; icon: string; hint: string }

defineProps<{ suggestions: Suggestion[] }>()
const emit = defineEmits<{ pick: [suggestion: Suggestion] }>()
</script>

<template>
  <div class="empty">
    <p class="hello">
      Cześć! Jestem asystentem zakupowym sklepu demonstracyjnego. Od czego zaczniemy?
    </p>
    <ul class="suggestions" aria-label="Sugerowane pytania">
      <li v-for="s in suggestions" :key="s.id">
        <button type="button" class="suggestion" @click="emit('pick', s)">
          <span class="icon" aria-hidden="true">{{ s.icon }}</span>
          <span class="text">
            <span class="label">{{ s.label }}</span>
            <span class="hint">{{ s.hint }}</span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.empty {
  padding: 0.5rem 0 1rem;
}
.hello {
  margin: 0 0 1rem;
  color: var(--text-muted);
  line-height: 1.5;
}
.suggestions {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.5rem;
}
.suggestion {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  text-align: left;
  font: inherit;
  color: var(--text);
  background: var(--bg-elev);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.65rem 0.8rem;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.suggestion:hover {
  border-color: color-mix(in oklab, var(--accent) 50%, var(--border));
  background: var(--accent-soft);
}
.icon {
  font-size: 1.2rem;
}
.text {
  display: grid;
  gap: 0.1rem;
}
.label {
  font-weight: 600;
  font-size: 0.92rem;
}
.hint {
  font-size: 0.78rem;
  color: var(--text-muted);
}
</style>
