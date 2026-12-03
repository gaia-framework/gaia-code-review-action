import { describe, expect, it } from '@jest/globals'
import { readFileSync } from 'node:fs'

describe('privileged workflow security', () => {
  const workflow = readFileSync('.github/workflows/review.yml', 'utf8')
  const metadata = readFileSync('action.yml', 'utf8')
  const source = [
    readFileSync('src/index.ts', 'utf8'),
    readFileSync('src/main.ts', 'utf8'),
    readFileSync('src/trigger.ts', 'utf8'),
    readFileSync('src/http.ts', 'utf8')
  ].join('\n')

  it('never checks out or executes pull-request source', () => {
    expect(workflow).not.toMatch(/actions\/checkout/)
    expect(workflow).not.toMatch(/^\s*run:/m)
    expect(source).not.toMatch(/node:child_process|child_process|execSync|spawn\(/)
  })

  it('grants only the required OIDC permission', () => {
    expect(workflow).toMatch(/contents: none/)
    expect(workflow).toMatch(/id-token: write/)
    expect(workflow).not.toMatch(/pull-requests:\s*write|checks:\s*write|contents:\s*write/)
  })

  it('pins its bundled action to an immutable commit', () => {
    expect(workflow).toMatch(/^\s*uses: \$\/\.\s*$/m)
    expect(workflow).not.toMatch(/uses:.*\$\{\{/)
  })

  it('targets the Node 24 bundled artifact', () => {
    expect(metadata).toMatch(/using: node24/)
    expect(metadata).toMatch(/main: dist\/index\.js/)
  })

  it('accepts only pull-request and explicit manual rerun shapes', () => {
    expect(source).toMatch(/eventName === 'pull_request_target'/)
    expect(source).toMatch(/eventName === 'workflow_dispatch'/)
    expect(source).toMatch(/inputs\.eventAction !== 'manual_rerun'/)
    expect(metadata).toMatch(/pull-request-number:/)
    expect(metadata).toMatch(/event-action:/)
  })

  it('bounds manual reruns to explicit workflow-call inputs', () => {
    expect(workflow).toMatch(/github\.event_name == 'workflow_dispatch'/)
    expect(workflow).toMatch(/inputs\.event_action == 'manual_rerun'/)
    expect(workflow).toMatch(/inputs\.pull_request_number != ''/)
    expect(workflow).toMatch(/pull-request-number: \$\{\{ inputs\.pull_request_number \}\}/)
  })
})
