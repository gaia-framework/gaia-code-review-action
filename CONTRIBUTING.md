# Contributing

Open a pull request against `main` from a topic branch on your fork. Describe the behavior you changed and how you tested it. Use the issue forms for bugs or feature requests. Follow the [code of conduct](CODE_OF_CONDUCT.md) and use the [private reporting channel](SECURITY.md) for security findings.

## Run the checks

Use the Node version in `.node-version`. From a fresh clone run:

```sh
npm ci
npm run all
npm audit --audit-level=high
git diff --exit-code -- dist/
```

When editing `src/`, run `npm run package` and commit the generated `dist/` files. The last command checks that a clean rebuild matches Git. Tests use fixtures and need no backend, tokens, or provider account. Keep Node type definitions on the action's Node 24 runtime line and use TypeScript 5.9 until the compiler upgrade is reviewed separately.

For workflow changes, preserve the caller's full commit pin, the backend's matching OIDC allowlist, and the reusable workflow's self-reference. GitHub resolves `$/.` at the called workflow's own commit. This keeps the bundled action and workflow together without checking out PR code.

The test toolchain overrides affected versions of `glob` and `minimatch` used by Jest and coverage. Reevaluate these overrides when their upstream dependency ranges include the patched versions. Verify coverage and bundle parity before removing them.

## Releases

The action is distributed as a GitHub Release. Its tag, package version and changelog heading share the same stable version. GitVersion calculates it from `main` and stable tags. The first release is `v0.1.0`. After that a change normally produces a patch. For a minor or breaking change, include `+semver: minor` or `+semver: major` in the commit message that lands on `main`.

1. From a clean, up-to-date `main` checkout with full history and tags, run `dotnet tool restore` and `npm run release:prepare`. This needs Node 24, a .NET SDK that runs GitVersion 6, and an authenticated GitHub CLI. It generates notes from merged PRs, updates `CHANGELOG.md`, and aligns `package.json` and the lockfile. The initial release already has its notes.
2. Review the changes on a topic branch and merge them through the usual PR process. If additional changes land before publication, refresh the notes. Keep version markers on the commits introducing the change.
3. After CI passes, run **Actions Ã¢â€ â€™ Release action Ã¢â€ â€™ Run workflow** on `main`. The workflow checks the GitVersion result, package and lockfile versions, changelog, tests and bundle. GitHub Actions tags that exact commit and publishes the reviewed changelog section. Rerunning the same revision is safe. The workflow skips forks and other branches.

Consumers should resolve the release tag to a full commit SHA, use it in their caller workflow, and update both backend OIDC allowlist settings together. See the [setup guide](README.md#2-choose-the-workflow-version).
