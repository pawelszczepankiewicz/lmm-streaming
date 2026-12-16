import { fileURLToPath } from 'node:url'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },

  css: ['~/assets/css/main.css'],

  app: {
    head: {
      htmlAttrs: { lang: 'pl' },
      title: 'Czat AI ze streamingiem',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'Streaming odpowiedzi LLM i interfejs czatu w Nuxt: SSE, fetch + ReadableStream, AbortController, useChat, bezpieczny markdown. Z działającym demo i inspektorem streamu.',
        },
        { name: 'color-scheme', content: 'light dark' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },

  // Strony z treścią są statyczne. Demo też, ale jego /api/chat działa jako funkcja serwerowa.
  routeRules: {
    '/': { prerender: true },
    '/streaming': { prerender: true },
    '/interfejs-czatu': { prerender: true },
    '/demo': { prerender: true },
  },

  nitro: {
    serverAssets: [
      // Treść tematów (markdown)
      { baseName: 'content', dir: `${rootDir}content` },
      // Pliki źródłowe, które strony tematów pokazują 1:1. Dzięki temu kod
      // na stronie jest dokładnie tym kodem, który działa w demo.
      {
        baseName: 'source',
        dir: rootDir,
        pattern: '{shared,app/composables,app/components,app/utils,server/api,server/utils,tests}/**/*.{ts,vue}',
      },
    ],
  },

  // Dane autora w stopce nie są trzymane w repozytorium. Ustawia się je zmiennymi
  // środowiskowymi (lokalnie w .env, na hostingu w ustawieniach projektu), np.
  // NUXT_PUBLIC_AUTHOR_NAME. Puste pola są w stopce ukrywane.
  runtimeConfig: {
    public: {
      authorName: '',
      authorRole: '',
      authorGithub: '',
      authorLinkedin: '',
      authorEmail: '',
      repoUrl: '',
    },
  },

  typescript: { strict: true },
})
