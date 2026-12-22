# GAIA Code Review Action

[![Continuous integration on main](https://github.com/gaia-framework/gaia-code-review-action/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gaia-framework/gaia-code-review-action/actions/workflows/ci.yml) [![SonarQube Cloud Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=gaia-framework_gaia-code-review-action&metric=alert_status)](https://sonarcloud.io/dashboard?id=gaia-framework_gaia-code-review-action)

Use your GAIA backend to review pull requests on GitHub. GitHub Actions sends the PR number to GAIA. Your backend reads the changes, runs the model you choose, and posts a review and a Check under your GitHub App's name. Model usage is billed to your provider account.

**Set `GAIA_CODE_REVIEW_URL` to your public HTTPS API base, including the path.** For a stock GAIA backend at `https://example.com`, use `https://example.com/api/v1`. If your API is exposed at `https://api.example.com/v1`, use that exact value. The action appends `/code-reviews/triggers/github-actions`. Use the same base when registering the GitHub App webhook.

## 1. Register your GitHub App

In the settings for the GitHub account or organization that owns the repositories, open **Developer settings**, then **GitHub Apps**, then **New GitHub App**. Create a dedicated review app with a unique name and a homepage URL. You can leave the user authorization callback blank.

| GitHub App setting     | Value                                                                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Webhook                | Select **Active**, keep SSL verification enabled, and append `/code-reviews/webhooks/github` to your public API base. For example, use `https://api.example.com/v1/code-reviews/webhooks/github`.                |
| Webhook secret         | Generate a random secret in your password or secrets manager. Enter it here and supply the same value to the backend.                                                                                            |
| Repository permissions | Set **Contents** and **Metadata** to read-only, and **Pull requests** and **Checks** to read and write. For the optional CI-summary feature, also grant read-only access to **Actions** and **Commit statuses**. |
| Subscribe to events    | Select **Check run** so the **Re-review** button can reach GAIA. GitHub sends installation events automatically.                                                                                                 |
| Installation access    | Choose **Only on this account** if all target repositories belong to this account or organization.                                                                                                               |

After creating the app, record its numeric **App ID** and its **slug** (the part after `github.com/apps/` on its GitHub App page). In the app settings, generate a private key under **Credentials** and **Key pairs** (some accounts show **Private keys** on the General page). Save the downloaded PEM in your backend's secret store. Under **Install App**, choose the account and select the repositories GAIA may review. [Register a GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app) · [Manage private keys](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps)

## 2. Choose the workflow version

Choose a version from [GitHub Releases](https://github.com/gaia-framework/gaia-code-review-action/releases). Copy the `CODE_REVIEW_APPROVED_WORKFLOW_REF=...` line from its release notes into your backend environment. Download `gaia-code-review.yml` from **Assets** on that same release. Its `uses:` line already points to the approved workflow and commit.

For the original [v0.1.0 release](https://github.com/gaia-framework/gaia-code-review-action/releases/tag/v0.1.0), use the [caller template from that tag](https://github.com/gaia-framework/gaia-code-review-action/blob/v0.1.0/examples/gaia-code-review.yml) and replace `WORKFLOW_SHA` with `0b13ae6de6974e4d7a301c3ce2902f39feb3d718`. Use the complete resulting `uses:` value for the backend ref.

## 3. Configure your GAIA backend

These settings apply to Framework backends that accept a single commit-pinned workflow ref. If you run Framework `v1.0.0`, use the [backend setup instructions for that release](https://github.com/gaia-framework/gaia-code-review-action/blob/v0.1.0/README.md#3-configure-your-gaia-backend).

The stock GAIA configuration reads these environment variables from your **backend deployment**.

| Backend variable                      | What to supply                                                                                                                                       |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CODE_REVIEW_ENABLED`                 | `true`                                                                                                                                               |
| `CODE_REVIEW_GITHUB_APP_ID`           | Numeric App ID from step 1.                                                                                                                          |
| `CODE_REVIEW_GITHUB_APP_SLUG`         | App slug from step 1, without the `[bot]` suffix.                                                                                                    |
| `CODE_REVIEW_GITHUB_WEBHOOK_SECRET`   | The secret you entered in the GitHub App's webhook settings. Inject it from your backend's secret store.                                             |
| `CODE_REVIEW_GITHUB_PRIVATE_KEY_PATH` | Path to the downloaded PEM as seen by the backend process. For a container, mount the file read-only, for example at `/run/secrets/gaia-review.pem`. |
| `CODE_REVIEW_APPROVED_WORKFLOW_REF`   | The full workflow reference from step 2, including the 40-character commit SHA after `@`.                                                            |
| `CODE_REVIEW_DEFAULT_MODEL`           | A provider-qualified model enabled on your backend. GAIA validates this default at startup.                                                          |

If your deployment injects the PEM contents directly, use `CODE_REVIEW_GITHUB_PRIVATE_KEY` in place of the path. Supply exactly one key source. Configure the model provider's credentials on the backend as you would for GAIA chat.

Restart the backend with these settings. In **GAIA Admin**, open **Code Review**, select **Sync installations**, and choose the installed repository. Select an active service user and a model available to it, then save the enabled repository binding in **Advisory** mode. This is where you choose which model reviews that repository.

## 4. Enable reviews in the target repository

1. Save the caller from step 2 as `.github/workflows/gaia-code-review.yml` on the default branch of each repository you want reviewed. Repositories using the same action version can share one backend pin. Install the GitHub App and enable a GAIA repository binding for each one.
2. In that repository's **Settings**, open **Secrets and variables**, then **Actions**, then **Variables**. Add `GAIA_CODE_REVIEW_URL` with the public API base you used for the webhook, for example `https://api.example.com/v1`.
3. Add the repository variable `GAIA_CODE_REVIEW_ENABLED` with the value `true` when you want reviews to start.

**The target repository needs no Actions secrets for this workflow.** GitHub issues a short-lived OIDC token for each dispatch. GAIA uses the App's private key on the backend to obtain installation tokens for reading changes and posting reviews. You do not need to create a personal access token or a GitHub App client secret.

## Verify a review

Open a non-draft pull request in the target repository. In **Actions**, look for a successful **GAIA Code Review** dispatch. Then check the PR for the completed **GAIA Code Review** Check and the review from your App's bot. The workflow finishes when GAIA accepts the request. The Check shows when the model review completes. An advisory Check can conclude **neutral**.

The caller starts reviews when a PR opens, reopens, becomes ready, or changes base. Closing it or converting it to draft sends a cancellation. Use **Re-review** on the Check for later commits, or select **Run workflow** under **Actions** and enter the PR number. Add `synchronize` to the caller's event list if you want a new review after every push.

A PR from a fork into your opted-in repository uses your repository's configuration and model budget. To pause workflow requests, set `GAIA_CODE_REVIEW_ENABLED` to `false`. To turn off **Re-review** as well, disable the repository binding in GAIA Admin.

## Upgrade the review workflow

Each deployment stays on its chosen version until its operator updates it.

1. Copy the new release's ref to your backend configuration.
2. Restart or redeploy every backend instance serving review requests. Update the `uses:` line in each participating repository to the value in the new caller file, preserving any custom triggers.

Coordinate the backend and caller updates because GAIA accepts one commit per workflow path at a time. A caller using the previous pin will receive an authorization error after the backend switches. Ordinary PRs and pushes require no pin updates.

## Development

Use the Node version in `.node-version`. Run `npm ci` and `npm run all` to check formatting, lint, types, tests, and the reproducible Rollup bundle. Run `npm audit --audit-level=high` to check runtime and build dependencies.

Start a topic branch from `develop` and open your pull request against `develop`. See [Contributing](CONTRIBUTING.md) for fork setup, local checks, and release preparation. Community participation follows the [code of conduct](CODE_OF_CONDUCT.md). Report security issues through the [private reporting channel](SECURITY.md).

## License

[MIT](LICENSE). The bundled dependencies have their own [third-party notices](THIRD_PARTY_NOTICES.txt).
