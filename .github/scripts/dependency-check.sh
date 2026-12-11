#!/usr/bin/env bash
# Software composition analysis (SCA): checks the dependencies in the given
# lockfiles for known vulnerabilities (CVEs and other advisories from osv.dev)
# and for licenses outside the allowed list (license data from deps.dev), with
# Google's osv-scanner.
#
# With BASE_SHA (a pull request) it fails only when the branch brings in a vulnerability or a
# disallowed license that the base branch does not have, so what is already
# there does not block unrelated work. Elsewhere (main, a manual run) it lists
# everything in the job summary without failing.
#
# Usage: bash .github/scripts/dependency-check.sh <lockfile>...
# Env:   BASE_SHA        compare with this commit (branch pushes)
#        EXTRA_LICENSES  more allowed SPDX ids for this repository, comma-separated
# Needs docker and jq.
#
# A package whose license is wrong or missing in deps.dev can be given the right
# one in osv-scanner.toml at the repository root:
#   [[PackageOverrides]]
#   name = "some-package"
#   ecosystem = "npm"
#   license.override = ["MIT"]
set -euo pipefail

# osv-scanner v2.7.1, pinned by digest so the image cannot change under us.
IMAGE='ghcr.io/google/osv-scanner@sha256:a70ffffc2bfd33482953e5d6b64c6fcdb30239717a07b0f0d3ab2859ce3e4cde'

# Licenses that let us use a package in closed-source apps without publishing our
# code (SPDX ids). Copyleft licenses (GPL, AGPL, SSPL...) are left out on purpose.
ALLOWED='MIT,MIT-0,Apache-2.0,BSD-2-Clause,BSD-3-Clause,ISC,0BSD,Unlicense,CC0-1.0,Zlib,BSL-1.0,BlueOak-1.0.0,Python-2.0,PostgreSQL,Unicode-DFS-2016,Unicode-3.0,W3C,CC-BY-3.0,CC-BY-4.0,OFL-1.1,MPL-2.0'
[ -z "${EXTRA_LICENSES:-}" ] || ALLOWED="$ALLOWED,$EXTRA_LICENSES"

LOCKFILES=("$@")
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/stdout}
# Under $HOME locally: Docker on a Mac can only see folders under the home folder.
WORK=$(mktemp -d "${RUNNER_TEMP:-$HOME}/dependency-check.XXXXXX")
trap 'git worktree remove --force "$WORK/base" 2>/dev/null || true; rm -rf "$WORK"' EXIT

# scan <dir> <out.json>
scan() {
  local dir=$1 out=$2 args=() code=0
  for f in "${LOCKFILES[@]}"; do
    [ -f "$dir/$f" ] && args+=(-L "/src/$f")
  done
  if [ ${#args[@]} -eq 0 ]; then
    echo '{"results":[]}' >"$out"
    return
  fi
  [ -f "$dir/osv-scanner.toml" ] && args+=(--config /src/osv-scanner.toml)
  docker run --rm -v "$dir:/src" "$IMAGE" scan source --format json \
    "--licenses=$ALLOWED" "${args[@]}" >"$out" || code=$?
  # 0: nothing found, 1: vulnerabilities or license violations found.
  # Anything else is a scanner error.
  if [ "$code" -gt 1 ]; then
    echo "::error::osv-scanner failed with exit code $code"
    exit "$code"
  fi
}

# Vulnerabilities, one line each: package, version, advisory id, CVSS score.
vulns() {
  jq -r '
    [ .results[]?.packages[]?
      | .package as $p
      | (.groups // [])[]
      | [$p.name, $p.version, .ids[0], (.max_severity // "")] | @tsv ]
    | unique | .[]' "$1"
}

# License problems, one line each: package, version, licenses, kind.
# "unknown" means deps.dev has no license for it: someone has to look.
licenses() {
  jq -r '
    [ .results[]?.packages[]?
      | select((.license_violations // []) | length > 0)
      | (.licenses // [] | join(" / ")) as $l
      | [.package.name, .package.version, (if $l == "" then "UNKNOWN" else $l end),
         (if (.license_violations | all(. == "UNKNOWN")) then "unknown" else "disallowed" end)]
      | @tsv ]
    | unique | .[]' "$1"
}

vuln_table() {
  echo '| Package | Version | Advisory | Score |'
  echo '|---|---|---|---|'
  awk -F'\t' '{ printf "| %s | %s | [%s](https://osv.dev/%s) | %s |\n", $1, $2, $3, $3, $4 }'
}

license_table() {
  echo '| Package | Version | License |'
  echo '|---|---|---|'
  awk -F'\t' '{ printf "| %s | %s | %s |\n", $1, $2, $3 }'
}

# section <title> <file> <table-fn> <empty-text>
section() {
  echo "#### $1"
  if [ -s "$2" ]; then
    "$3" <"$2"
  else
    echo "$4"
  fi
  echo
}

scan "$PWD" "$WORK/head.json"
vulns "$WORK/head.json" >"$WORK/vulns.tsv"
licenses "$WORK/head.json" >"$WORK/lic.tsv"
awk -F'\t' '$4 == "disallowed"' "$WORK/lic.tsv" >"$WORK/bad.tsv"
awk -F'\t' '$4 == "unknown"' "$WORK/lic.tsv" >"$WORK/unknown.tsv"
count() { wc -l <"$1" | tr -d ' '; }

if [ -z "${BASE_SHA:-}" ]; then
  {
    echo "### Dependency check (${LOCKFILES[*]})"
    echo "$(count "$WORK/vulns.tsv") known vulnerabilities, $(count "$WORK/bad.tsv") disallowed licenses, $(count "$WORK/unknown.tsv") packages without a known license."
    echo
    section "Known vulnerabilities" "$WORK/vulns.tsv" vuln_table "None."
    section "Licenses not allowed" "$WORK/bad.tsv" license_table "None."
    section "License unknown (check by hand, or set it in osv-scanner.toml)" "$WORK/unknown.tsv" license_table "None."
    echo "#### Licenses in use"
    echo '| License | Packages |'
    echo '|---|---|'
    jq -r '(.license_summary // [])[] | "| \(.name) | \(.count) |"' "$WORK/head.json"
  } >>"$SUMMARY"
  [ ! -s "$WORK/vulns.tsv" ] || echo "::warning::$(count "$WORK/vulns.tsv") known vulnerabilities in dependencies; see the job summary."
  [ ! -s "$WORK/bad.tsv" ] || echo "::warning::$(count "$WORK/bad.tsv") dependencies with a license that is not allowed; see the job summary."
  exit 0
fi

# Pull request: scan the base commit too and keep only what is new.
git cat-file -e "$BASE_SHA^{commit}" 2>/dev/null || git fetch --quiet --depth=1 origin "$BASE_SHA"
git worktree add --quiet --detach "$WORK/base" "$BASE_SHA"
scan "$WORK/base" "$WORK/base.json"
vulns "$WORK/base.json" | cut -f1,3 | sort -u >"$WORK/base.vulns"
licenses "$WORK/base.json" | cut -f1,3 | sort -u >"$WORK/base.lic"
git worktree remove --force "$WORK/base"

# New = a package/advisory or package/license pair the base does not have, so a
# version bump that keeps the same advisory or license is not new.
new_only() { # <base keys> <head rows> <column of the second key>
  awk -F'\t' -v k="$3" 'NR == FNR { seen[$1 FS $2] = 1; next } !(($1 FS $k) in seen)' "$1" "$2"
}
new_only "$WORK/base.vulns" "$WORK/vulns.tsv" 3 >"$WORK/new.vulns"
new_only "$WORK/base.lic" "$WORK/bad.tsv" 3 >"$WORK/new.bad"
new_only "$WORK/base.lic" "$WORK/unknown.tsv" 3 >"$WORK/new.unknown"

nv=$(count "$WORK/new.vulns")
nb=$(count "$WORK/new.bad")
{
  echo "### Dependency check (${LOCKFILES[*]})"
  if [ "$nv" -eq 0 ] && [ "$nb" -eq 0 ]; then
    echo "This change adds no known vulnerabilities and no disallowed licenses."
    echo
  fi
  [ "$nv" -eq 0 ] || section "New known vulnerabilities: use a fixed version (see the advisory)" "$WORK/new.vulns" vuln_table ""
  [ "$nb" -eq 0 ] || section "New licenses not allowed: pick another package, or agree an exception" "$WORK/new.bad" license_table ""
  [ ! -s "$WORK/new.unknown" ] || section "New packages without a known license (not blocking; please check)" "$WORK/new.unknown" license_table ""
  echo "Already on the base branch: $(wc -l <"$WORK/base.vulns" | tr -d ' ') vulnerabilities, $(wc -l <"$WORK/base.lic" | tr -d ' ') license findings."
} >>"$SUMMARY"

[ "$nv" -eq 0 ] || echo "::error::This change adds $nv known vulnerabilities in dependencies; see the job summary."
[ "$nb" -eq 0 ] || echo "::error::This change adds $nb dependencies with a license that is not allowed; see the job summary."
[ ! -s "$WORK/new.unknown" ] || echo "::warning::This change adds $(count "$WORK/new.unknown") dependencies without a known license; see the job summary."
if [ "$nv" -gt 0 ] || [ "$nb" -gt 0 ]; then
  exit 1
fi
