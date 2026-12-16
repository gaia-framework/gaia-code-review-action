# Contributing

## Open a pull request

Branch from the latest upstream `develop` for fixes, features, and documentation. On a fork, `origin` is your fork and `upstream` is `gaia-framework/gaia-code-review-action`. After cloning your fork:

```sh
git remote add upstream https://github.com/gaia-framework/gaia-code-review-action.git
git fetch upstream develop
git switch --no-track -c improve-review-setup upstream/develop
```

Add the remote only once. If you work in a clone of the upstream repository, use `origin` in the fetch and switch commands. Replace `improve-review-setup` with your branch name.

Run the [local checks](#run-the-checks), commit your changes, and push your topic branch with `git push -u origin HEAD`. In GitHub, select **gaia-framework/gaia-code-review-action** as the base repository and **develop** as the base branch. Describe what changed and how you tested it. Maintainers promote reviewed changes from `develop` to `main` for releases.

Use the issue forms for bugs or feature requests. Follow the [code of conduct](CODE_OF_CONDUCT.md) and use the [private reporting channel](SECURITY.md) for security findings.

## Run the checks

Use the Node version in `.node-version`. From a fresh clone run:

```sh
npm ci --ignore-scripts
npm run all
npm audit --audit-level=high
git diff --exit-code -- dist/
```

When editing `src/`, run `npm run package` and commit the generated `dist/` files. The last command checks that a clean rebuild matches Git. Tests use fixtures and need no backend, tokens, or provider account. Keep Node type definitions on the action's Node 24 runtime line and use TypeScript 5.9 until the compiler upgrade is reviewed separately.

For workflow changes, preserve the caller's full commit pin, the backend's matching OIDC allowlist, and the reusable workflow's self-reference. GitHub resolves `$/.` at the called workflow's own commit. This keeps the bundled action and workflow together without checking out PR code.

The test toolchain overrides affected versions of `glob` and `minimatch` used by Jest and coverage. Reevaluate these overrides when their upstream dependency ranges include the patched versions. Verify coverage and bundle parity before removing them.

## Releases

The action is distributed as a GitHub Release. Its tag, package version and changelog heading share the same stable version. GitVersion calculates it from `main` and stable tags. The first release is `v0.1.0`. After that a change normally produces a patch. For a minor or breaking change, include `+semver: minor` or `+semver: major` in the commit message that lands on `main`.

1. Open a release PR from `develop` to `main`. After it lands, start from a clean, up-to-date `main` checkout with full history and tags. Run `dotnet tool restore` and `npm run release:prepare`. This needs Node 24, a .NET SDK that runs GitVersion 6, and an authenticated GitHub CLI. It generates notes from merged PRs, updates `CHANGELOG.md`, and aligns `package.json` and the lockfile.
2. Create a release-preparation branch from that checkout before committing the generated files. Open its PR against `main`. Refresh the notes if additional changes land before publication. After publication, the release workflow opens a sync PR into `develop` for the tagged commit. Use a merge commit to preserve the release history.
3. After CI passes, run **Actions → Release action → Run workflow** on `main`. The workflow checks the GitVersion result, package and lockfile versions, changelog, tests and bundle. GitHub Actions tags that exact commit and publishes the reviewed changelog section. Rerunning the same revision is safe. The workflow skips forks and other branches.

Verify that the published notes include `CODE_REVIEW_APPROVED_WORKFLOW_REF` and that the `uses:` line in the attached `gaia-code-review.yml` has the same workflow path and full commit SHA. See the [setup guide](README.md#2-choose-the-workflow-version) for operator instructions.
