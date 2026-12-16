<script setup lang="ts">
import type { ProductCard } from '#shared/types/chat'

defineProps<{ items: ProductCard[] }>()
const emit = defineEmits<{ add: [product: ProductCard] }>()
</script>

<template>
  <ul class="carousel" aria-label="Polecane produkty">
    <li v-for="product in items" :key="product.id">
      <ChatProductCard :product="product" @add="emit('add', $event)" />
    </li>
  </ul>
</template>

<style scoped>
.carousel {
  list-style: none;
  margin: 0.6rem -0.2rem 0.8rem;
  padding: 0.2rem 0.2rem 0.5rem;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(150px, 46%);
  gap: 0.6rem;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
}
.carousel > li {
  scroll-snap-align: start;
}
</style>
