import type { ProductCard } from '#shared/types/chat'

// Fikcyjny katalog sklepu demonstracyjnego. W prawdziwym wdrożeniu te dane
// zwraca narzędzie search_products (API sklepu), a nie model.
export const PRODUCTS: ProductCard[] = [
  {
    id: 'aero-run-2',
    name: 'Aero Run 2',
    price: 349,
    currency: 'PLN',
    inStock: true,
    tagline: 'Lekki, na asfalt i szybsze treningi',
    hue: 212,
  },
  {
    id: 'trail-grip-x',
    name: 'Trail Grip X',
    price: 389,
    currency: 'PLN',
    inStock: true,
    tagline: 'Agresywny bieżnik na leśne ścieżki',
    hue: 145,
  },
  {
    id: 'cloud-daily',
    name: 'Cloud Daily',
    price: 299,
    currency: 'PLN',
    inStock: false,
    tagline: 'Mocna amortyzacja na codzienne kilometry',
    hue: 24,
  },
]
