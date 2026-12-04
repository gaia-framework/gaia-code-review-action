import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [revision, changelogPath, outputDirectory] = process.argv.slice(2)
if (!revision || revision.length !== 40 || !/^[0-9a-f]+$/.test(revision)) {
  throw new Error('Expected a full lowercase Git commit SHA.')
}
if (!changelogPath || !outputDirectory) {
  throw new Error('Usage: node scripts/release-setup.ts COMMIT CHANGELOG_SECTION OUTPUT_DIRECTORY')
}

const workflowPath = 'gaia-framework/gaia-code-review-action/.github/workflows/review.yml'
const template = readFileSync('examples/gaia-code-review.yml', 'utf8')
const uses = `uses: ${workflowPath}@WORKFLOW_SHA`
if (
  template.split('WORKFLOW_SHA').length !== 2 ||
  !template.split(/\r?\n/).some((line) => line.trim() === uses)
) {
  throw new Error('Expected one WORKFLOW_SHA placeholder in the reusable workflow reference.')
}

const changelog = readFileSync(changelogPath, 'utf8').trimEnd()
if (!changelog.trim()) throw new Error('The reviewed changelog section is empty.')
const reference = `${workflowPath}@${revision}`
const notes = [
  changelog,
  '',
  '### Set up this release',
  '',
  'Set this environment variable on your GAIA backend.',
  '',
  '```dotenv',
  `CODE_REVIEW_APPROVED_WORKFLOW_REF=${reference}`,
  '```',
  '',
  'Download `gaia-code-review.yml` from this release and place it in `.github/workflows/` in the repository you want reviewed.',
  '',
  `[Setup and upgrades](https://github.com/gaia-framework/gaia-code-review-action/blob/${revision}/README.md)`,
  ''
].join('\n')

mkdirSync(outputDirectory, { recursive: true })
writeFileSync(
  join(outputDirectory, 'gaia-code-review.yml'),
  template.replace(uses, `uses: ${reference}`)
)
writeFileSync(join(outputDirectory, 'notes.md'), notes)
