<script setup lang="ts">
import { computed, useId } from 'vue'
import type { ProductCard } from '#shared/types/chat'

const props = defineProps<{ product: ProductCard }>()
const emit = defineEmits<{ add: [product: ProductCard] }>()
const titleId = useId()

// Cena i dostępność zawsze z danych sklepu, nigdy z tekstu modelu
const price = computed(() =>
  new Intl.NumberFormat('pl-PL', { style: 'currency', currency: props.product.currency }).format(props.product.price),
)
</script>

<template>
  <article class="card" :aria-labelledby="titleId">
    <div class="thumb" :style="{ '--hue': product.hue }" aria-hidden="true">👟</div>
    <h4 :id="titleId" class="name">{{ product.name }}</h4>
    <p class="tagline">{{ product.tagline }}</p>
    <div class="row">
      <p class="price">{{ price }}</p>
      <p class="stock" :class="{ out: !product.inStock }">
        {{ product.inStock ? 'Dostępny' : 'Niedostępny' }}
      </p>
    </div>
    <button type="button" class="add" :disabled="!product.inStock" @click="emit('add', product)">
      {{ product.inStock ? 'Do koszyka' : 'Brak w magazynie' }}
    </button>
  </article>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  height: 100%;
  padding: 0.6rem;
  background: var(--bg-elev);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}
.thumb {
  display: grid;
  place-items: center;
  aspect-ratio: 16 / 10;
  border-radius: calc(var(--radius) - 4px);
  font-size: 2.2rem;
  background:
    radial-gradient(circle at 30% 25%, hsl(var(--hue) 90% 80% / 0.9), transparent 60%),
    linear-gradient(135deg, hsl(var(--hue) 70% 55%), hsl(calc(var(--hue) + 40) 70% 40%));
}
.name {
  margin: 0.25rem 0 0;
  font-size: 0.95rem;
  font-weight: 650;
}
.tagline {
  margin: 0;
  font-size: 0.8rem;
  color: var(--text-muted);
  line-height: 1.35;
}
.row {
  margin-top: auto;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}
.price {
  margin: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.stock {
  margin: 0;
  font-size: 0.75rem;
  color: var(--ok);
}
.stock.out { color: var(--text-subtle); }
.add {
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  padding: 0.45rem 0.6rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--accent);
  background: var(--accent);
  color: var(--on-accent);
  cursor: pointer;
}
.add:hover:not(:disabled) { background: var(--accent-strong); }
.add:disabled {
  background: transparent;
  border-color: var(--border);
  color: var(--text-subtle);
  cursor: not-allowed;
}
</style>
