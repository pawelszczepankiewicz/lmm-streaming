<script setup lang="ts">
// Dane autora pochodzą ze zmiennych środowiskowych (NUXT_PUBLIC_AUTHOR_*), nie z repozytorium
const config = useRuntimeConfig().public

const links = computed(() =>
  [
    { label: 'Kod źródłowy', href: config.repoUrl },
    { label: 'GitHub', href: config.authorGithub },
    { label: 'LinkedIn', href: config.authorLinkedin },
    { label: 'E-mail', href: config.authorEmail ? `mailto:${config.authorEmail}` : '' },
  ].filter(link => link.href),
)
</script>

<template>
  <footer class="site-footer">
    <div class="container foot">
      <p v-if="config.authorName" class="who">
        <strong>{{ config.authorName }}</strong>
        <span v-if="config.authorRole"> · {{ config.authorRole }}</span>
      </p>
      <ul v-if="links.length" class="links">
        <li v-for="link in links" :key="link.label">
          <a :href="link.href" target="_blank" rel="noopener noreferrer">{{ link.label }}</a>
        </li>
      </ul>
      <p class="made">Nuxt 4 · Vue 3 · TypeScript · bez kluczy API, odpowiedzi modelu są symulowane</p>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: 5rem;
  border-top: 1px solid var(--border);
  background: var(--bg-elev);
}
.foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.5rem;
  padding-block: 1.5rem;
  font-size: 0.88rem;
  color: var(--text-muted);
}
.who { margin: 0; }
.who strong { color: var(--text); }
.links {
  display: flex;
  gap: 1rem;
  list-style: none;
  margin: 0;
  padding: 0;
}
.links a { color: var(--text-muted); }
.links a:hover { color: var(--accent); }
.made {
  margin: 0 0 0 auto;
  font-size: 0.8rem;
  color: var(--text-subtle);
}
@media (max-width: 720px) {
  .made { margin-left: 0; }
}
</style>
