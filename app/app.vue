<script setup lang="ts">
// Motyw ustawiamy przed pierwszym malowaniem, żeby nie było mignięcia jasnej strony
useHead({
  titleTemplate: title => (title && title !== 'Czat AI ze streamingiem' ? `${title} · Czat AI ze streamingiem` : 'Czat AI ze streamingiem'),
  script: [
    {
      key: 'theme',
      tagPosition: 'head',
      innerHTML: `try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`,
    },
  ],
})
</script>

<template>
  <a href="#main" class="skip-link">Przejdź do treści</a>
  <AppHeader />
  <NuxtPage />
  <AppFooter />
</template>
