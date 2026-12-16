import MarkdownIt from 'markdown-it'
import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'

export interface TocEntry { id: string; title: string; number?: string }
export interface RenderedTopic { html: string; toc: TocEntry[] }

const LANGS: Record<string, string> = { ts: 'typescript', typescript: 'typescript', vue: 'vue', json: 'json', bash: 'bash', sh: 'bash', html: 'html' }

let highlighterPromise: Promise<HighlighterCore> | undefined
function getHighlighter() {
  highlighterPromise ??= createHighlighterCore({
    themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
    langs: [
      import('shiki/langs/typescript.mjs'),
      import('shiki/langs/vue.mjs'),
      import('shiki/langs/json.mjs'),
      import('shiki/langs/bash.mjs'),
      import('shiki/langs/html.mjs'),
    ],
    engine: createJavaScriptRegexEngine(),
  })
  return highlighterPromise
}

/**
 * Renderuje temat z markdownu do HTML-a (na serwerze, w czasie prerenderu).
 *
 * Rozszerzenia:
 * - blok kodu z ```ts file=ścieżka``` (opcjonalnie region=nazwa) wczytuje prawdziwy plik
 *   z repozytorium, więc kod na stronie jest tym samym kodem, który działa w demo;
 * - akapit zaczynający się od „W skrócie:” dostaje klasę callout;
 * - linki do /demo wyglądają jak przyciski.
 */
export async function renderTopic(markdown: string): Promise<RenderedTopic> {
  const highlighter = await getHighlighter()
  const md = new MarkdownIt({ html: false, linkify: false, typographer: false })
  const env: { toc: TocEntry[]; ids: Set<string> } = { toc: [], ids: new Set() }

  const tokens = md.parse(markdown, env)
  await resolveFileIncludes(tokens)

  md.renderer.rules.fence = (tokens, idx) => {
    const token = tokens[idx]!
    const meta = parseInfo(token.info)
    const lang = LANGS[meta.lang] ?? 'text'
    const code = token.content.replace(/\n$/, '')
    const highlighted = lang === 'text'
      ? `<pre class="shiki plain"><code>${md.utils.escapeHtml(code)}</code></pre>`
      : highlighter.codeToHtml(code, {
          lang,
          themes: { light: 'github-light', dark: 'github-dark' },
          defaultColor: false,
        })

    const label = meta.file
      ? `<span class="code-file" title="Ten plik działa w demo">${md.utils.escapeHtml(meta.file)}${meta.region ? ` <span class="code-region">#${md.utils.escapeHtml(meta.region)}</span>` : ''}</span><span class="code-badge">z repozytorium · działa w demo</span>`
      : `<span class="code-lang">${lang === 'text' ? '' : md.utils.escapeHtml(meta.lang)}</span>`

    return `<figure class="code-block${meta.file ? ' is-source' : ''}">`
      + `<figcaption class="code-head">${label}<button type="button" class="code-copy" data-copy>Kopiuj</button></figcaption>`
      + highlighted
      + '</figure>\n'
  }

  md.renderer.rules.heading_open = (tokens, idx, options, envArg, self) => {
    const token = tokens[idx]!
    const inline = tokens[idx + 1]
    if ((token.tag === 'h2' || token.tag === 'h3') && inline?.type === 'inline') {
      const text = inline.content.replace(/`/g, '')
      const match = /^(\d+)\.\s+(.*)$/.exec(text)
      const id = uniqueId(slugify(text), env.ids)
      token.attrSet('id', id)
      env.toc.push({ id, title: match ? match[2]! : text, number: match?.[1] })
    }
    return self.renderToken(tokens, idx, options)
  }

  md.renderer.rules.table_open = () => '<div class="table-wrap"><table>\n'
  md.renderer.rules.table_close = () => '</table></div>\n'

  md.renderer.rules.link_open = (tokens, idx, options, envArg, self) => {
    const token = tokens[idx]!
    const href = String(token.attrGet('href') ?? '')
    if (href.startsWith('/demo')) token.attrJoin('class', 'demo-link')
    else if (/^https?:\/\//.test(href)) {
      token.attrSet('target', '_blank')
      token.attrSet('rel', 'noopener noreferrer')
    }
    return self.renderToken(tokens, idx, options)
  }

  let html = md.renderer.render(tokens, md.options, env)
  html = html.replace(/<p><strong>W skrócie:<\/strong>/g, '<p class="tldr"><strong>W skrócie:</strong>')

  return { html, toc: env.toc }
}

function parseInfo(info: string) {
  const [lang = '', ...rest] = info.trim().split(/\s+/)
  const attrs = Object.fromEntries(rest.map(part => part.split('=') as [string, string]))
  return { lang, file: attrs.file as string | undefined, region: attrs.region as string | undefined }
}

async function resolveFileIncludes(tokens: ReturnType<InstanceType<typeof MarkdownIt>['parse']>) {
  for (const token of tokens) {
    if (token.type !== 'fence') continue
    const { file, region } = parseInfo(token.info)
    if (!file) continue
    const source = await readSourceFile(file)
    token.content = region ? extractRegion(source, region, file) : stripRegionMarkers(source)
  }
}

async function readSourceFile(file: string): Promise<string> {
  const value: unknown = await useStorage('assets:source').getItem(file.replaceAll('/', ':'))
  if (typeof value === 'string') return value
  // w buildzie produkcyjnym Nitro pakuje pliki .ts i .vue jako binarne (Uint8Array)
  if (value instanceof Uint8Array) return new TextDecoder().decode(value)
  throw new Error(`[topics] Nie znaleziono pliku do wstawienia: ${file}`)
}

const REGION_START = /^\s*(?:\/\/|<!--)\s*#region\s+(\S+)/
const REGION_END = /^\s*(?:\/\/|<!--)\s*#endregion/

/** Wycina fragment pliku między `// #region nazwa` a `// #endregion` i usuwa wspólne wcięcie. */
export function extractRegion(source: string, region: string, file = ''): string {
  const lines = source.split('\n')
  const start = lines.findIndex(l => REGION_START.exec(l)?.[1] === region)
  if (start === -1) throw new Error(`[topics] Brak regionu "${region}" w ${file}`)
  const out: string[] = []
  for (const line of lines.slice(start + 1)) {
    if (REGION_END.test(line)) break
    if (!REGION_START.test(line)) out.push(line)
  }
  const indent = Math.min(...out.filter(l => l.trim()).map(l => /^\s*/.exec(l)![0].length))
  return out.map(l => l.slice(indent)).join('\n')
}

/** Usuwa znaczniki regionów z całego pliku, żeby nie zaśmiecały wyświetlanego kodu. */
export function stripRegionMarkers(source: string) {
  return source.split('\n').filter(l => !REGION_START.test(l) && !REGION_END.test(l)).join('\n')
}

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/`/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .split('-')
    .slice(0, 7)
    .join('-')
}

function uniqueId(base: string, ids: Set<string>) {
  let id = base
  for (let i = 2; ids.has(id); i++) id = `${base}-${i}`
  ids.add(id)
  return id
}
