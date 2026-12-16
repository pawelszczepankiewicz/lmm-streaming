### 1. Z jakich komponentów zbudujesz widget czatu?

**W skrócie:** Rozdzielam stan i logikę sieciową (composable `useChat`) od komponentów prezentacyjnych. Komponenty dostają dane przez propsy i emitują zdarzenia, więc łatwo je testować i podmieniać, np. inne karty produktów dla innego sklepu.

```
ChatWidget
├── ChatLauncher            pływający przycisk (aria-expanded, licznik nowych wiadomości)
└── ChatPanel               okno na desktopie, pełny ekran na telefonie
    ├── ChatHeader          nazwa asystenta, „nowa rozmowa”, minimalizuj, zamknij
    ├── MessageList         przewijanie, auto-scroll, role="log"
    │   ├── MessageItem
    │   │   ├── MarkdownText
    │   │   ├── ProductCarousel → ProductCard
    │   │   └── MessageActions   kopiuj, 👍/👎, ponów
    │   ├── ToolStatus      „Szukam produktów…”
    │   └── TypingIndicator
    ├── SuggestedPrompts    pytania na start („Pomóż mi dobrać rozmiar”)
    └── ChatComposer        textarea + przycisk Wyślij/Stop
```

W demo ten podział jest dosłowny: `ChatPanel` → `ChatMessageList` → `ChatMessageItem` → `ChatMarkdown` / `ChatProductCarousel`, a cały stan trzyma `useChat`. Panel jest osadzony na stałe (bez launchera), żeby obok zmieścił się inspektor streamu.

### 2. Jak modelujesz wiadomość?

**W skrócie:** Wiadomość ma id, rolę, status i listę **części** (`parts`). Treść asystenta to nie tylko tekst: może zawierać karty produktów, statusy narzędzi czy przyciski. Części to discriminated union, a każdy typ ma swój komponent.

```ts file=shared/types/chat.ts region=message
```

Statusy to prosta maszyna stanów: `streaming → done | error | aborted`. Od statusu zależy UI: kursor przy tekście, przycisk „Ponów”, wyłączony feedback. `stopReason` pozwala dodatkowo pokazać, że odpowiedź ucięto przez limit tokenów.

### 3. Napisz composable `useChat`

```ts file=app/composables/useChat.ts
```

Co warto podkreślić:
- **Mutujesz przez proxy.** `ref([])` opakowuje obiekty dopiero przy odczycie z tablicy. Mutacja oryginalnego obiektu sprzed `push()` zmienia dane, ale **nie odświeża widoku**. To klasyczny błąd w kodzie z AI.
- **`requestAnimationFrame`:** tokeny przychodzą częściej niż 60 razy na sekundę, więc łączę je w jedną aktualizację na klatkę.
- Osobny status `aborted` od `error`, bo przerwanie przez użytkownika to nie błąd.
- `onScopeDispose` sprząta po odmontowaniu, a `controller === ctrl` chroni przed wyścigiem przy szybkim „ponów”.
- Historię przycina i tak backend, bo okno kontekstu i koszty są jego odpowiedzialnością. Front nie wysyła np. nieudanych odpowiedzi.
- Dane produktów przechodzą przez schemat zod, zanim trafią do widoku: zepsuty event zostaje zalogowany, a widget działa dalej.
- `fetch` da się wstrzyknąć. W demo inspektor streamu owija go i rozdziela body przez `tee()`, a w testach podstawiam mock.

### 4. Jak bezpiecznie renderować markdown, który dopiero spływa?

**W skrócie:** Parsuję markdown (np. `marked`) i **zawsze sanityzuję HTML** (DOMPurify) przed `v-html`. Model może zwrócić złośliwy HTML, choćby przez prompt injection z opisu produktu. W trakcie streamu domykam tymczasowo niedomknięte bloki kodu, żeby layout nie skakał.

```vue file=app/components/chat/ChatMarkdown.vue region=component
```

Dodatkowo:
- **Linki:** hook DOMPurify przepuszcza tylko dozwolone domeny (np. domenę sklepu), a resztę zamienia na zwykły tekst. Model potrafi wymyślić URL albo dać się namówić na link phishingowy.

```ts file=app/utils/sanitizeHtml.ts
```

- **Wydajność:** parsowanie całego tekstu przy każdym tokenie to O(n²). Rozwiązania: parsuj w batchach (rAF, patrz wyżej), zakończone wiadomości renderuj raz (osobny komponent, który nie zmienia propsów), dziel tekst na bloki i parsuj ponownie tylko ostatni.
- **SSR:** DOMPurify potrzebuje DOM, więc na serwerze używa się `isomorphic-dompurify` albo renderuje markdown tylko na kliencie. W demo wiadomości powstają wyłącznie w przeglądarce.
- Bez `v-html` też się da: parser do AST (np. `markdown-it` i własny renderer na komponentach Vue). Bezpieczniejsze i daje kontrolę, np. podmianę linku produktu na kartę.

[▶ Prompt injection w demo](/demo?ask=injection)

### 5. Jak zrobić auto-scroll, który nie przeszkadza?

**W skrócie:** Przewijam na dół tylko wtedy, gdy użytkownik *już jest* przy dole. Jeśli przewinął w górę, żeby coś doczytać, nie wyrywam go z tego miejsca. Pokazuję wtedy przycisk „↓ Nowe wiadomości”.

```ts file=app/components/chat/ChatMessageList.vue region=autoscroll
```

Alternatywy: `watch` z `flush: 'post'` na treści ostatniej wiadomości albo trik CSS z `flex-direction: column-reverse` (przeglądarka sama trzyma dół, ale komplikuje kolejność i dostępność).

[▶ Sprawdź w demo przy wolnym modelu](/demo?speed=slow&ask=streaming)

### 6. Jak zadbać o wydajność przy długiej rozmowie?

- Tylko ostatnia wiadomość się zmienia, więc zakończone wiadomości nie powinny się przerenderowywać. Pomaga osobny komponent `MessageItem` z kluczem `id` i niezmiennymi propsami (ewentualnie `v-memo`).
- `key` z `id`, nigdy z indeksu (retry i usuwanie wiadomości mieszają wtedy stan komponentów).
- Batchowanie tokenów (rAF).
- Bardzo długa historia: wirtualizacja listy albo pokazywanie ostatnich N wiadomości z „pokaż wcześniejsze”.
- Duże, niezmienne dane (np. lista produktów z API) trzymaj w `shallowRef`, żeby Vue nie robił głębokiego proxy.

### 7. Jak zaprojektować UX czekania?

- **Wiadomość użytkownika pojawia się natychmiast** (optimistic UI).
- **Typing indicator** od razu po wysłaniu, zanim przyjdzie pierwszy token.
- **Status narzędzi** zamiast ciszy: „Szukam produktów…”, „Sprawdzam dostępność…”.
- **Skeletony kart produktów**, gdy wiadomo, że przyjdą produkty.
- Przycisk **Wyślij zamienia się w Stop** podczas generowania.
- **Sugerowane pytania** na start. Pusty input to bariera, bo użytkownik nie wie, o co może zapytać.
- Metryka do obserwowania: TTFT p95, czyli jak długo 95% użytkowników czeka na pierwszy token. W demo inspektor mierzy TTFT każdej odpowiedzi.

[▶ Wolny model: wskaźnik pisania i status narzędzia](/demo?speed=slow&ask=buty)

### 8. Jak wyświetlić produkty z odpowiedzi modelu (generative UI)?

**W skrócie:** Model nie pisze HTML-a z kartami. Backend wykonuje narzędzie `search_products` i wysyła frontendowi **ustrukturyzowane dane** (event `products`), które renderuję swoim komponentem `ProductCard`. **Cena i dostępność zawsze pochodzą z danych sklepu, nigdy z tekstu modelu,** bo model potrafi pomylić albo wymyślić cenę.

```vue file=app/components/chat/ChatMessageItem.vue region=parts
```

Klucz z indeksem jest tu w porządku, bo części wiadomości tylko się dopisują, nigdy nie zmieniają kolejności.

Dodatkowo:
- dane produktów waliduj (np. zod) przed renderem, bo zepsuty event nie może wywrócić widgetu;
- akcje z konsekwencjami (dodanie do koszyka) wykonuje **użytkownik kliknięciem**, a nie model samodzielnie;
- kliknięcie karty → event w analityce (np. `select_item` w GA4), żeby mierzyć, czy asystent sprzedaje.

[▶ Karty produktów w demo](/demo?ask=buty)

### 9. Jak zrobić dobre pole do pisania?

```vue file=app/components/chat/ChatComposer.vue region=textarea
```

```ts file=app/components/chat/ChatComposer.vue region=keys
```

- Auto-wysokość: CSS `field-sizing: content` (nowe Chromium) albo fallback w JS (`height = 'auto'`, potem `height = scrollHeight + 'px'`).
- **iOS Safari przybliża stronę, gdy input ma font-size poniżej 16px.** Daj minimum 16px.
- Po wysłaniu: wyczyść pole i zostaw na nim focus.
- `enterkeyhint="send"` zmienia klawisz Enter na klawiaturze telefonu na „Wyślij”.
- Wyślij i Stop to w demo **jeden przycisk**, który zmienia rolę. Dzięki temu focus z klawiatury nie ucieka, gdy zaczyna się stream.

### 10. Jak zadbać o dostępność czatu?

- Launcher to `<button>` z `aria-label="Otwórz asystenta"` i `aria-expanded`.
- Panel: `role="dialog"` z `aria-label`, focus przenoszony do inputa po otwarciu, `Escape` zamyka, a po zamknięciu focus wraca na launcher.
- Lista wiadomości: `role="log"` (domyślnie `aria-live="polite"`). **Nie ogłaszaj każdego tokenu**, bo czytnik ekranu by zwariował. Lepiej: `aria-busy="true"` w trakcie streamu i osobny, wizualnie ukryty region, w którym po zakończeniu pojawia się cała odpowiedź.
- Kontrast, widoczny focus, obsługa klawiaturą (Tab dociera do kart produktów i ich przycisków).
- `prefers-reduced-motion` wyłącza animacje typing indicatora.
- Od czerwca 2025 w UE obowiązuje European Accessibility Act, który obejmuje też sklepy internetowe.

### 11. Gdzie przechowywać historię rozmowy?

| Gdzie | Plusy | Minusy |
|---|---|---|
| Pamięć (tylko stan) | najprościej | znika po odświeżeniu i przejściu na inną stronę sklepu |
| `sessionStorage` | przetrwa nawigację w karcie | nie przechodzi między kartami |
| `localStorage` | przetrwa zamknięcie przeglądarki | prywatność (wspólny komputer), RODO, ~5 MB |
| Backend + `conversationId` | historia na wielu urządzeniach, analityka, ewaluacje | trzeba zarządzać danymi osobowymi i retencją |

Rozsądnie: `conversationId` w `sessionStorage` lub `localStorage` i treść na backendzie. W sklepie z klasyczną nawigacją (przeładowanie strony przy każdym kliknięciu) bez tego rozmowa znika po przejściu na kartę produktu. Synchronizację między kartami da `BroadcastChannel` albo zdarzenie `storage`.

### 12. Jakie przypadki brzegowe obsłużysz?

- Podwójne wysłanie (Enter + klik), więc blokada w trakcie streamu.
- Brak sieci: zdarzenia `offline` i `online` oraz komunikat.
- 429 (limit zapytań): czytelny komunikat, ewentualnie odliczanie z `Retry-After`.
- Bardzo długa odpowiedź albo `max_tokens`: informacja o ucięciu.
- Użytkownik zamyka panel w trakcie streamu: decyzja produktowa, czy przerwać, czy dokończyć w tle.
- Wklejony ogromny tekst: `maxlength` plus walidacja na backendzie.
- Odmowa lub pusta odpowiedź modelu: komunikat zastępczy.
- Karta przeglądarki w tle: `requestAnimationFrame` się wtedy wstrzymuje, więc flush po zakończeniu streamu musi i tak się wykonać (w `useChat` jest wywołany wprost po pętli).

[▶ HTTP 429 w demo](/demo?fault=rate-limit&ask=buty) [▶ Limit tokenów](/demo?fault=max-tokens&ask=streaming)

### 13. Feedback i akcje przy wiadomości

👍/👎 (z opcjonalnym komentarzem), „kopiuj”, „ponów”. Feedback z `messageId` trafia na backend i jest **paliwem do ewaluacji**: zbiór złych odpowiedzi staje się zestawem testowym przy zmianach promptu lub modelu.

### 14. Jak testować komponent czatu?

- **Vitest + Vue Test Utils:** `useChat` z zamockowanym `fetch` (zwraca `new Response(readableStream)`), asercje na `messages` i statusy.
- **Komponenty:** renderowanie części `text` i `products`, sanityzacja (`<img onerror>` w treści nie trafia do DOM).
- **Playwright:** pełny przepływ z `page.route()` udającym SSE, przycisk Stop, nawigacja klawiaturą.
- **Dostępność:** `@axe-core/playwright`.
- **Na prawdziwych sklepach:** ten sam widget wygląda inaczej w każdym motywie, więc testy wizualne na kilku szablonach.

Mock z testów `useChat` w tym repozytorium. Reaguje na `abort` tak jak prawdziwy `fetch`, więc da się przetestować przycisk Stop i odmontowanie widgetu:

```ts file=tests/useChat.test.ts region=mock-stream
```

Testy obejmują m.in. błąd w połowie streamu, stream bez `done`, przerwanie, walidację produktów, nieznane eventy, 429 z `Retry-After`, blokadę podwójnego wysłania i retry. Uruchomienie: `npm test`.
