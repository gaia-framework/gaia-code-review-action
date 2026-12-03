#!/usr/bin/env bash
set -euo pipefail

# Both commands calculate against main so local preparation and the release runner agree.
[[ "$(git branch --show-current)" == main ]] || { echo "Check out main first." >&2; exit 1; }
# Git Bash otherwise converts GitVersion's slash options to Windows paths.
version=$(MSYS2_ARG_CONV_EXCL='*' dotnet tool run dotnet-gitversion -- /showvariable MajorMinorPatch /nonormalize /nofetch)
version=${version%$'\r'}
[[ "$version" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] || { echo "Expected a stable GitVersion result." >&2; exit 1; }
tag="v$version"
package_version=$(node -p "require('./package.json').version")

case "${1:-}" in
  prepare)
    [[ -z "$(git status --porcelain)" && "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] || { echo "Start from a clean, updated main branch." >&2; exit 1; }
    if git show-ref --verify --quiet "refs/tags/$tag"; then echo "$tag already exists." >&2; exit 1; fi
    previous=$(git tag --merged HEAD --sort=-version:refname --list 'v*' | grep -Ex 'v[0-9]+\.[0-9]+\.[0-9]+' | head -1 || true)
    args=(-f "tag_name=$tag" -f "target_commitish=$(git rev-parse HEAD)")
    if [[ -n "$previous" ]]; then args+=(-f "previous_tag_name=$previous"); fi
    notes=$(gh api --method POST 'repos/{owner}/{repo}/releases/generate-notes' "${args[@]}" --jq .body)
    [[ -n "$notes" ]] || { echo "GitHub returned empty release notes." >&2; exit 1; }
    tmp=$(mktemp)
    trap 'rm -f "$tmp"' EXIT
    {
      printf '# Changelog\n\n## %s\n\n' "$tag"
      printf '%s\n' "$notes" | sed 's/^## /### /'
      awk -v heading="## $tag" '/^## v[0-9]/ {keep=($0 != heading)} keep {print}' CHANGELOG.md | sed '1s/^/\n/'
    } > "$tmp"
    if [[ "$package_version" != "$version" ]]; then npm version "$version" --no-git-tag-version --ignore-scripts; fi
    cp "$tmp" CHANGELOG.md
    echo "Review CHANGELOG.md and the package versions in a release-preparation PR."
    ;;
  verify)
    [[ "$package_version" == "$version" ]] || { echo "Prepare $tag before publishing (package.json is $package_version)." >&2; exit 1; }
    node -e "const l=require('./package-lock.json'); if(l.version !== process.argv[1] || l.packages[''].version !== process.argv[1]) process.exit(1)" "$version"
    [[ "$(grep -m1 '^## v' CHANGELOG.md)" == "## $tag" ]] || { echo "Missing changelog entry for $tag." >&2; exit 1; }
    awk -v heading="## $tag" '$0==heading {show=1;next} /^## v[0-9]/ {show=0} show {print}' CHANGELOG.md > "${2:?Supply an output path for the release notes}"
    grep -q '[^[:space:]]' "$2" || { echo "Release notes are empty." >&2; exit 1; }
    echo "$tag"
    ;;
  *) echo "Usage: bash scripts/release.sh prepare | verify NOTES_FILE" >&2; exit 2 ;;
esac
