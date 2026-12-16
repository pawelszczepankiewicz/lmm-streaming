<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <p class="tool-status">
    <span class="spinner" aria-hidden="true" />
    {{ label }}
  </p>
</template>

<style scoped>
.tool-status {
  margin: 0.25rem 0 0.75rem;
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-size: 0.88rem;
  color: var(--text-muted);
  background: var(--bg-sunken);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 0.35rem 0.8rem 0.35rem 0.6rem;
}
.spinner {
  width: 0.9rem;
  height: 0.9rem;
  border-radius: 50%;
  border: 2px solid color-mix(in oklab, var(--accent) 25%, transparent);
  border-top-color: var(--accent);
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) {
  .spinner { animation-duration: 3s; }
}
</style>
