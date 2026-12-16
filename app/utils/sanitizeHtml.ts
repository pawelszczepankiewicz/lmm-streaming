import DOMPurify from 'dompurify'

// Domeny, do których model może linkować (np. domena sklepu). Reszta linków traci href.
const ALLOWED_HOSTS = ['example.com']

// Znaczniki, których odpowiedź modelu nigdy nie potrzebuje
const FORBID_TAGS = ['img', 'style', 'iframe', 'form', 'input', 'button', 'svg', 'math']

let blockedLinks = 0
let hookInstalled = false

function installLinkHook() {
  if (hookInstalled) return
  hookInstalled = true
  // Model potrafi wymyślić URL albo dać się namówić na link phishingowy
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    // brak href: DOMPurify mógł go już usunąć (np. javascript:), nie ma czego sprawdzać
    if (node.tagName !== 'A' || !node.hasAttribute('href')) return
    const href = node.getAttribute('href')!
    if (!isAllowedUrl(href)) {
      node.removeAttribute('href')
      blockedLinks++
    } else {
      node.setAttribute('rel', 'noopener noreferrer')
      node.setAttribute('target', '_blank')
    }
  })
}

/** Sanityzuje HTML z odpowiedzi modelu. Zwraca też liczbę usuniętych elementów, atrybutów i linków. */
export function sanitizeHtml(dirty: string): { html: string; removed: number } {
  installLinkHook()
  blockedLinks = 0
  const html = DOMPurify.sanitize(dirty, { FORBID_TAGS, FORBID_ATTR: ['style'] })
  return { html, removed: DOMPurify.removed.length + blockedLinks }
}

export function isAllowedUrl(href: string, origin = globalThis.location?.origin ?? 'http://localhost'): boolean {
  try {
    const url = new URL(href, origin)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false
    return url.origin === origin || ALLOWED_HOSTS.includes(url.hostname)
  } catch {
    return false
  }
}
