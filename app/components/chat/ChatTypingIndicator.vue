<template>
  <p class="typing">
    <span class="dot" aria-hidden="true" />
    <span class="dot" aria-hidden="true" />
    <span class="dot" aria-hidden="true" />
    <span class="visually-hidden">Asystent pisze…</span>
  </p>
</template>

<style scoped>
.typing {
  margin: 0.25rem 0 0.75rem;
  display: inline-flex;
  gap: 0.3rem;
  padding: 0.7rem 0.9rem;
  background: var(--bubble-assistant);
  border: 1px solid var(--border);
  border-radius: 1rem 1rem 1rem 0.35rem;
}
.dot {
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 50%;
  background: var(--text-subtle);
  animation: bounce 1.2s ease-in-out infinite;
}
.dot:nth-child(2) { animation-delay: 0.15s; }
.dot:nth-child(3) { animation-delay: 0.3s; }
@keyframes bounce {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }
  30% { transform: translateY(-4px); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .dot { animation: none; opacity: 0.7; }
}
</style>
