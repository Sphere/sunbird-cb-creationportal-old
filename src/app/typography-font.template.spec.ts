import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * The Material typography font must be a family LIST. A single quoted string such as
 * 'Roboto, sans-serif' compiles to font: ... "Roboto, sans-serif" -- one font name that does
 * not exist -- and <body class="mat-typography"> then made every element without its own
 * font-family fall back to the browser's serif font.
 */
describe('Material typography font family', () => {
  const scss = readFileSync(join(__dirname, '../styles/mat-typography.scss'), 'utf8')
  const html = readFileSync(join(__dirname, '../index.html'), 'utf8')

  it('passes the families as a Sass list', () => {
    // Prettier lays the lists out one item per line: compare with the whitespace folded away.
    const flat = scss.replace(/\s+/g, '')
    expect(flat).toContain('brand-family:(Roboto,sans-serif,)')
    expect(flat).toContain('plain-family:(Roboto,sans-serif,)')
  })

  it('never passes a quoted comma-separated family', () => {
    expect(scss).not.toMatch(/(brand|plain)-family:\s*['"][^'"]*,[^'"]*['"]/)
  })

  it('applies the typography on the body, which is why the family matters app-wide', () => {
    expect(html).toMatch(/<body[^>]*class="[^"]*\bmat-typography\b/)
  })
})
