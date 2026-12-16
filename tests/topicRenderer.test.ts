import { describe, expect, it } from 'vitest'
import { extractRegion, stripRegionMarkers } from '../server/utils/topicRenderer'

const source = [
  'const a = 1',
  '// #region demo',
  '  function hello() {',
  '    return 1',
  '  }',
  '// #endregion',
  '<template>',
  '  <!-- #region tpl -->',
  '  <p>Hej</p>',
  '  <!-- #endregion -->',
  '</template>',
].join('\n')

describe('wstawianie plików źródłowych do treści', () => {
  it('wycina region i usuwa wspólne wcięcie', () => {
    expect(extractRegion(source, 'demo')).toBe('function hello() {\n  return 1\n}')
  })

  it('obsługuje regiony w szablonie Vue', () => {
    expect(extractRegion(source, 'tpl')).toBe('<p>Hej</p>')
  })

  it('zgłasza błąd, gdy regionu nie ma (build ma się wywrócić, a nie pokazać pusty kod)', () => {
    expect(() => extractRegion(source, 'brak', 'plik.ts')).toThrow(/brak/)
  })

  it('usuwa znaczniki regionów z całego pliku', () => {
    expect(stripRegionMarkers(source)).not.toMatch(/#region|#endregion/)
  })
})
