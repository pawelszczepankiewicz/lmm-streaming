<script setup lang="ts">
const links = [
  { to: '/streaming', label: 'Streaming', short: 'Streaming' },
  { to: '/interfejs-czatu', label: 'Interfejs czatu', short: 'UI czatu' },
]
</script>

<template>
  <header class="site-header">
    <div class="container bar">
      <NuxtLink to="/" class="brand">
        <span class="mark" aria-hidden="true">✦</span>
        <span>Czat AI <span class="brand-dim">· streaming</span></span>
      </NuxtLink>
      <nav aria-label="Główna nawigacja" class="nav">
        <NuxtLink v-for="link in links" :key="link.to" :to="link.to" class="nav-link" :aria-label="link.label">
          <span class="long">{{ link.label }}</span><span class="short" aria-hidden="true">{{ link.short }}</span>
        </NuxtLink>
        <NuxtLink to="/demo" class="nav-link nav-demo" aria-label="Demo na żywo">
          <span class="pulse" aria-hidden="true" /><span class="long">Demo na żywo</span><span class="short" aria-hidden="true">Demo</span>
        </NuxtLink>
      </nav>
      <ThemeToggle />
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: color-mix(in oklab, var(--bg) 82%, transparent);
  backdrop-filter: saturate(1.4) blur(12px);
  border-bottom: 1px solid var(--border);
}
.bar {
  display: flex;
  align-items: center;
  gap: 1rem;
  height: 3.75rem;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text);
  text-decoration: none;
  white-space: nowrap;
}
.brand-dim {
  font-weight: 500;
  color: var(--text-muted);
}
.mark {
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 8px;
  background: linear-gradient(135deg, var(--accent), color-mix(in oklab, var(--accent) 50%, #ff7ab6));
  color: #fff;
  font-size: 0.85rem;
}
.nav {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}
.nav-link {
  padding: 0.4rem 0.7rem;
  border-radius: var(--radius-sm);
  font-size: 0.92rem;
  font-weight: 550;
  color: var(--text-muted);
  text-decoration: none;
  white-space: nowrap;
}
.nav-link:hover { color: var(--text); background: var(--bg-sunken); }
.nav-link.router-link-active { color: var(--text); background: var(--bg-sunken); }
.nav-demo {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--accent);
}
.pulse {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 0 color-mix(in oklab, var(--accent) 60%, transparent);
  animation: pulse 2s infinite;
}
@keyframes pulse {
  70% { box-shadow: 0 0 0 6px transparent; }
  100% { box-shadow: 0 0 0 0 transparent; }
}
@media (prefers-reduced-motion: reduce) {
  .pulse { animation: none; }
}
.short { display: none; }
@media (max-width: 720px) {
  .brand-dim { display: none; }
  .long { display: none; }
  .short { display: inline; }
  .nav { gap: 0; }
  .nav-link { padding: 0.4rem 0.45rem; font-size: 0.85rem; }
  .pulse { display: none; }
}
@media (max-width: 480px) {
  .bar { gap: 0.5rem; }
  .brand > span:last-child { display: none; }
}
</style>
