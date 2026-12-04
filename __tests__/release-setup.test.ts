import { afterEach, beforeEach, describe, expect, it } from '@jest/globals'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const script = resolve('scripts/release-setup.ts')
const template = readFileSync('examples/gaia-code-review.yml', 'utf8')
const sha = '0123456789abcdef0123456789abcdef01234567'
const approved = `gaia-framework/gaia-code-review-action/.github/workflows/review.yml@${sha}`
let directory: string

function generate(revision = sha) {
  execFileSync(process.execPath, [script, revision, 'changelog.md', 'setup'], {
    cwd: directory,
    stdio: 'pipe'
  })
}

describe('release setup files', () => {
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'gaia-review-setup-'))
    mkdirSync(join(directory, 'examples'))
    writeFileSync(join(directory, 'examples/gaia-code-review.yml'), template)
    writeFileSync(join(directory, 'changelog.md'), 'The reviewed changelog.\n')
  })

  afterEach(() => rmSync(directory, { recursive: true, force: true }))

  it('pins both files to the same revision and preserves the caller workflow', () => {
    generate()
    const caller = readFileSync(join(directory, 'setup/gaia-code-review.yml'), 'utf8')
    const notes = readFileSync(join(directory, 'setup/notes.md'), 'utf8')

    expect(caller).toBe(template.replace('WORKFLOW_SHA', sha))
    expect(caller).toContain(`uses: ${approved}`)
    expect(notes).toContain('The reviewed changelog.')
    expect(notes).toContain(`/blob/${sha}/README.md)`)
    expect(notes.match(/^CODE_REVIEW_.*$/gm)).toEqual([
      `CODE_REVIEW_APPROVED_WORKFLOW_REF=${approved}`
    ])
    expect(notes).not.toContain('WORKFLOW_SHA')
    generate()
    expect(readFileSync(join(directory, 'setup/notes.md'), 'utf8')).toBe(notes)
    expect(readFileSync(join(directory, 'setup/gaia-code-review.yml'), 'utf8')).toBe(caller)
  })

  it.each(['v0.1.0', sha.slice(0, 12), `${sha}\n`, sha.replace('f', 'z')])(
    'rejects a tag or invalid SHA',
    (revision) => {
      expect(() => generate(revision)).toThrow(/full lowercase Git commit SHA/)
    }
  )

  it.each([
    template.replace('WORKFLOW_SHA', 'main'),
    template.replace('review.yml@WORKFLOW_SHA', 'other.yml@WORKFLOW_SHA'),
    `${template}# WORKFLOW_SHA\n`
  ])('rejects a missing, misplaced or duplicate workflow pin', (invalid) => {
    writeFileSync(join(directory, 'examples/gaia-code-review.yml'), invalid)
    expect(() => generate()).toThrow(/placeholder/)
  })

  it('requires reviewed notes', () => {
    writeFileSync(join(directory, 'changelog.md'), '\n')
    expect(() => generate()).toThrow(/changelog section is empty/)
  })
})
