<script setup lang="ts">
defineProps<{ html: string }>()
const router = useRouter()

// Treść przychodzi jako HTML (wyrenderowany z naszego markdownu na serwerze),
// więc zachowanie przycisków i linków podpinamy przez delegację zdarzeń.
async function onClick(e: MouseEvent) {
  const target = e.target as HTMLElement

  const copyButton = target.closest<HTMLButtonElement>('[data-copy]')
  if (copyButton) {
    const code = copyButton.closest('figure')?.querySelector('pre')?.textContent ?? ''
    try {
      await navigator.clipboard.writeText(code)
      copyButton.textContent = 'Skopiowano'
      setTimeout(() => (copyButton.textContent = 'Kopiuj'), 1500)
    } catch {}
    return
  }

  // linki wewnętrzne bez przeładowania strony
  const link = target.closest<HTMLAnchorElement>('a[href^="/"]')
  if (link && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault()
    await router.push(link.getAttribute('href')!)
  }
}
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- własna treść, renderowana na serwerze z plików w repo -->
  <div class="prose" @click="onClick" v-html="html" />
</template>
