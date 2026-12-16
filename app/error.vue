<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.statusCode === 404)
useSeoMeta({ title: notFound.value ? 'Nie ma takiej strony' : 'Błąd' })
</script>

<template>
  <AppHeader />
  <main id="main" class="container error-page">
    <p class="kicker">{{ error.statusCode }}</p>
    <h1>{{ notFound ? 'Nie ma takiej strony' : 'Coś poszło nie tak' }}</h1>
    <p class="lead">{{ notFound ? 'Ten adres nie prowadzi do żadnego tematu.' : error.message }}</p>
    <button type="button" class="btn primary" @click="clearError({ redirect: '/' })">Wróć na start</button>
  </main>
</template>

<style scoped>
.error-page {
  padding-block: 6rem;
  max-width: 40rem;
}
</style>
