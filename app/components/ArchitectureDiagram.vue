<template>
  <figure class="arch" aria-labelledby="arch-caption">
    <div class="lanes">
      <section class="node">
        <p class="node-kicker">Przeglądarka</p>
        <h3 class="node-title">Widget czatu</h3>
        <ul>
          <li><code>fetch</code> POST + <code>AbortController</code></li>
          <li><code>readSSE()</code>: chunki → eventy</li>
          <li>renderuje na bieżąco, „Stop”</li>
        </ul>
      </section>

      <div class="wire" aria-hidden="true">
        <span class="arrow right">POST /api/chat</span>
        <span class="arrow left stream">SSE · text/event-stream<span class="packets"><i /><i /><i /></span></span>
      </div>

      <section class="node is-core">
        <p class="node-kicker">Backend · Nuxt / Nitro</p>
        <h3 class="node-title">Twój serwer</h3>
        <ul>
          <li>walidacja, auth, rate limit</li>
          <li>system prompt + historia</li>
          <li>przepisuje stream na SSE</li>
          <li>przerywa model, gdy klient się rozłączy</li>
        </ul>
      </section>

      <div class="wire" aria-hidden="true">
        <span class="arrow right">wywołanie ze streamem</span>
        <span class="arrow left stream">fragmenty tekstu<span class="packets"><i /><i /><i /></span></span>
      </div>

      <section class="node">
        <p class="node-kicker">Dostawca LLM</p>
        <h3 class="node-title">np. AWS Bedrock</h3>
        <ul>
          <li>generuje token po tokenie</li>
          <li>stream eventów</li>
          <li>prośby o narzędzia (tool calls)</li>
        </ul>
      </section>
    </div>
    <figcaption id="arch-caption">
      <strong>Zasada nr 1:</strong> klucz do API modelu nigdy nie trafia do przeglądarki. Między widgetem a modelem zawsze stoi Twój backend.
    </figcaption>
  </figure>
</template>

<style scoped>
.arch {
  margin: 0;
  padding: clamp(1rem, 3vw, 1.5rem);
  background: var(--bg-elev);
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 6px);
  box-shadow: var(--shadow-md);
}
.lanes {
  display: grid;
  grid-template-columns: 1fr minmax(7.5rem, 0.6fr) 1fr minmax(7.5rem, 0.6fr) 1fr;
  align-items: stretch;
}
.node {
  padding: 0.9rem 1rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg);
}
.node.is-core {
  border-color: color-mix(in oklab, var(--accent) 45%, var(--border));
  background: color-mix(in oklab, var(--accent) 6%, var(--bg));
}
.node-kicker {
  margin: 0;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--accent);
}
.node-title {
  margin: 0.15rem 0 0.5rem;
  font-size: 1rem;
  font-weight: 650;
}
.node ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.3rem;
  font-size: 0.84rem;
  color: var(--text-muted);
  line-height: 1.4;
}
.node li::before {
  content: '·';
  margin-right: 0.4rem;
  color: var(--text-subtle);
}
.node code {
  font-family: var(--font-mono);
  font-size: 0.92em;
  color: var(--text);
}
.wire {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1.4rem;
  padding: 0 0.4rem;
}
.arrow {
  position: relative;
  display: block;
  padding-bottom: 0.35rem;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  line-height: 1.3;
  text-align: center;
  color: var(--text-muted);
  border-bottom: 1.5px solid var(--border-strong);
}
.arrow::after {
  content: '';
  position: absolute;
  bottom: -5px;
  width: 8px;
  height: 8px;
  border: solid var(--border-strong);
  border-width: 1.5px 1.5px 0 0;
}
.arrow.right::after { right: 0; rotate: 45deg; }
.arrow.left::after { left: 0; rotate: -135deg; }
.arrow.stream {
  color: var(--accent);
  border-bottom-color: color-mix(in oklab, var(--accent) 60%, transparent);
}
.arrow.stream::after { border-color: color-mix(in oklab, var(--accent) 60%, transparent); }
.packets {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -3.5px;
  height: 6px;
  overflow: hidden;
}
.packets i {
  position: absolute;
  top: 0;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
  animation: flow 2.4s linear infinite;
}
.packets i:nth-child(2) { animation-delay: -0.8s; }
.packets i:nth-child(3) { animation-delay: -1.6s; }
@keyframes flow {
  from { left: 100%; }
  to { left: -6px; }
}
@media (prefers-reduced-motion: reduce) {
  .packets { display: none; }
}
figcaption {
  margin-top: 1rem;
  font-size: 0.92rem;
  line-height: 1.5;
  color: var(--text-muted);
}
figcaption strong { color: var(--text); }

@media (max-width: 860px) {
  .lanes {
    grid-template-columns: 1fr;
  }
  .wire {
    flex-direction: row;
    justify-content: center;
    gap: 1rem;
    padding: 0.6rem 0;
  }
  .arrow {
    flex: 1;
    max-width: 11rem;
  }
  .arrow.right::after { right: 0; rotate: 135deg; }
  .arrow.left::after { left: 0; rotate: -45deg; }
  .packets { display: none; }
  .arrow.right { text-align: left; }
  .arrow.left { text-align: right; }
  .arrow.right::before { content: '↓ '; }
  .arrow.left::before { content: '↑ '; }
  .arrow, .arrow.stream { border-bottom: 0; padding: 0; }
  .arrow::after { display: none; }
}
</style>
