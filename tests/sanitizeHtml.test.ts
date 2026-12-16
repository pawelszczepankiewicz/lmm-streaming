// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { isAllowedUrl, sanitizeHtml } from '../app/utils/sanitizeHtml'

describe('sanitizeHtml', () => {
  it('usuwa <img onerror> z odpowiedzi modelu', () => {
    const { html, removed } = sanitizeHtml('<p>Opis <img src="x" onerror="alert(1)"> produktu</p>')
    expect(html).toBe('<p>Opis  produktu</p>')
    expect(removed).toBeGreaterThan(0)
  })

  it('zabiera href linkom spoza dozwolonych domen', () => {
    const { html } = sanitizeHtml('<a href="https://evil.example/login">rabat</a>')
    expect(html).toBe('<a>rabat</a>')
  })

  it('zostawia linki do dozwolonej domeny i dodaje rel', () => {
    const { html, removed } = sanitizeHtml('<a href="https://example.com/">sklep</a>')
    expect(html).toContain('href="https://example.com/"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(removed).toBe(0)
  })

  it('nie przepuszcza javascript: ani skryptów', () => {
    const { html } = sanitizeHtml('<a href="javascript:alert(1)">klik</a><script>alert(1)</script>')
    expect(html).toBe('<a>klik</a>')
  })
})

describe('isAllowedUrl', () => {
  it('akceptuje linki względne i tę samą domenę', () => {
    expect(isAllowedUrl('/demo', 'https://app.test')).toBe(true)
    expect(isAllowedUrl('https://app.test/x', 'https://app.test')).toBe(true)
  })

  it('odrzuca obce domeny i inne protokoły', () => {
    expect(isAllowedUrl('https://example.com.evil.test', 'https://app.test')).toBe(false)
    expect(isAllowedUrl('data:text/html,hi', 'https://app.test')).toBe(false)
  })
})
