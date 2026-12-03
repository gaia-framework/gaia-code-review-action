# Reporting a security issue

Use the repository's [private vulnerability report](https://github.com/gaia-framework/gaia-code-review-action/security/advisories/new) when available. While the repository is private, or if the form is unavailable, email [contact@gaiaframework.com](mailto:contact@gaiaframework.com) with the subject **GAIA Code Review Action security report**. Ask for a private channel before sending technical details.

Include the affected workflow commit, the impact, and a minimal reproduction with synthetic data. Keep reports out of public issues and pull requests. Redact OIDC tokens, GitHub App private keys, webhook secrets, provider keys, and private PR contents. Maintainers will coordinate investigation, remediation, and disclosure with the reporter.

## Trust boundary

The caller runs on `pull_request_target`. Its only write permission is `id-token: write`. The reusable workflow dispatches metadata using the action bundled at its own commit. It must never check out or execute a contributor's code. The backend verifies GitHub's OIDC claims and the approved workflow SHA, then uses the operator's GitHub App permissions to read the PR and publish the review. Keep the API base URL in a maintainer-controlled repository variable.
