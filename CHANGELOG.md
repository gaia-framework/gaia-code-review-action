# Changelog

## v0.1.5

This patch [updates test dependencies](https://github.com/gaia-framework/gaia-code-review-action/pull/27) to resolve audit findings and [simplifies the release checks and test token setup](https://github.com/gaia-framework/gaia-code-review-action/pull/24). The bundled action and workflow permissions are unchanged. Existing installations can keep their current pin.

[Compare v0.1.4 and v0.1.5](https://github.com/gaia-framework/gaia-code-review-action/compare/v0.1.4...v0.1.5)

## v0.1.4

The [README](https://github.com/gaia-framework/gaia-code-review-action/pull/18) now links to the latest CI results on `main` and the SonarQube Cloud quality gate. The action code and permissions are unchanged. Existing installations can keep their current workflow pin.

[Compare v0.1.3 and v0.1.4](https://github.com/gaia-framework/gaia-code-review-action/compare/v0.1.3...v0.1.4)

## v0.1.3

CI and release jobs now install dependencies with lifecycle scripts disabled. The action handles long trailing slash sequences in URLs in linear time, and the bundle build avoids rescanning long runs of whitespace. Includes updated regression tests and the rebuilt JavaScript bundle. [Implementation and tests](https://github.com/gaia-framework/gaia-code-review-action/pull/13)

To upgrade, use the pinned caller workflow from the release assets and update the backend’s approved workflow reference to the same revision. Existing installations can keep their current pin.

[Compare v0.1.2 and v0.1.3](https://github.com/gaia-framework/gaia-code-review-action/compare/v0.1.2...v0.1.3)

## v0.1.2

After the approved release publishes its pinned review-workflow asset, synchronize that release back into develop. Update the action package and changelog for the new release.

## v0.1.1

Download `gaia-code-review.yml` from the release assets and copy the matching `CODE_REVIEW_APPROVED_WORKFLOW_REF` from the release notes. Both pin the reusable workflow to the same full commit SHA. The publisher downloads the asset and checks its contents before making the release visible. [Pinned caller workflow](https://github.com/gaia-framework/gaia-code-review-action/pull/3)

Existing installations can keep their current pin. To upgrade, update the backend's approved workflow and each caller together. Framework v1.0.0 operators also need the separate workflow SHA setting described in the [v0.1.0 backend setup guide](https://github.com/gaia-framework/gaia-code-review-action/blob/v0.1.0/README.md#3-configure-your-gaia-backend).

The contributor guide now covers creating a branch from `develop`, and PRs into that branch run tests and verify that the bundle can be reproduced. The setup guides also include a [punctuation correction](https://github.com/gaia-framework/gaia-code-review-action/pull/1).

[Full changelog](https://github.com/gaia-framework/gaia-code-review-action/compare/v0.1.0...v0.1.1)

## v0.1.0

- Dispatch pull-request reviews and cancellations to the operator's GAIA backend using GitHub OIDC.
- Support versioned API bases including `/v1` and `/api/v1`, with the GitHub App and model credentials held by the backend.
- Provide a SHA-pinned caller example, setup instructions, and a private security reporting contact.
