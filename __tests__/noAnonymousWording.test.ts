/**
 * No string a person reads or hears says "anonymous" (SCRUM-1577). The store listing keeps the word out of every field
 * because App Review 1.2 is read as rejecting "random or anonymous chat", and the app showed it beside a chat button. It
 * was not exact either: Blend’n knows who each person is; other guests see a nickname until someone shows who they are.
 *
 * A source pin over `app/`, `components/` and `lib/` (the preview harness included, so design shots match the app):
 * string literals, template parts and JSX text, read through the TypeScript parser, so comments never count.
 *
 * What it cannot see:
 * - a single lowercase token ("anonymous", "prefs-anonymous") is taken for code: a union member, a key, a test id. A
 *   visible one-word label in lowercase would pass here; RevealBar's eye word is pinned by its own test instead;
 * - text the server writes (push bodies, bell rows, emails, error sentences) and text built from parts that only meet at
 *   run time.
 */
import fs from 'fs'
import path from 'path'
import ts from 'typescript'

const ROOT = path.join(__dirname, '..')
const DIRS = ['app', 'components', 'lib']
const WORD = /anonym/i
/** A code token, not a sentence: one lowercase word, maybe kebab-cased. */
const TOKEN = /^[a-z][a-z0-9_-]*$/

function sources(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = path.join(dir, entry.name)
    if (entry.isDirectory()) return sources(rel)
    return /\.(ts|tsx)$/.test(entry.name) ? [rel] : []
  })
}

/** Every piece of text the file could hand to the screen or a screen reader, with its line. */
function wordingIn(rel: string, text = fs.readFileSync(path.join(ROOT, rel), 'utf8')): string[] {
  const file = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, rel.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const out: string[] = []
  const visit = (node: ts.Node) => {
    const isJsx = ts.isJsxText(node)
    if (isJsx || ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const s = (node as ts.LiteralLikeNode).text
      if (WORD.test(s) && (isJsx || !TOKEN.test(s))) out.push(`${rel}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${s.trim()}`)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return out
}

describe('no visible or spoken string says "anonymous"', () => {
  it('under app/, components/ and lib/', () => {
    expect(DIRS.flatMap(sources).flatMap((rel) => wordingIn(rel))).toEqual([])
  })

  it('catches a label, a sentence and JSX text, and skips comments and code tokens', () => {
    const sample = [
      "// anonymous in a comment",
      "type V = 'anonymous' | 'named'",
      "const id = 'prefs-anonymous'",
      "const meta = 'Anonymous'",
      'const why = `You and ${name} · anonymous chat open`',
      'const el = <Text>You’re anonymous here</Text>',
    ].join('\n')
    expect(wordingIn('sample.tsx', sample).map((s) => s.replace(/^sample\.tsx:\d+ /, ''))).toEqual([
      'Anonymous',
      '· anonymous chat open',
      'You’re anonymous here',
    ])
  })
})
