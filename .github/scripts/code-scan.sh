#!/usr/bin/env bash
# SAST: scans our own source code for security bugs with Semgrep (OSS engine,
# no account, no code sent anywhere; rule packs are downloaded from the public
# Semgrep Registry).
#
# With BASE_SHA (a branch push: the main commit it started from) it fails only
# on findings the branch introduces, so existing ones do not block unrelated
# work. Without it (main, a manual run) it lists every finding in the job
# summary without failing.
#
# Usage: bash .github/scripts/code-scan.sh <config>...
#   a config is a rules file in the repo or a registry pack (p/php). Silence one
#   line with a `nosemgrep: <rule-id>` comment that says why.
# Needs docker and jq.
set -euo pipefail

# semgrep 1.188.0, pinned by digest so the image cannot change under us.
IMAGE='semgrep/semgrep@sha256:6b9720fe4840fd9469f9189ce61a8cfa5ff6200c786e7ef5a822c3ec58f880c8'
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/stdout}
# Under $HOME locally: Docker on a Mac can only see folders under the home folder.
OUT=$(mktemp -d "${RUNNER_TEMP:-$HOME}/code-scan.XXXXXX")
trap 'rm -rf "$OUT"' EXIT

configs=()
for c in "$@"; do configs+=(--config "$c"); done
if [ ${#configs[@]} -eq 0 ]; then
  echo "Usage: $0 <config>..." >&2
  exit 2
fi

args=(scan "${configs[@]}" --metrics=off --disable-version-check --text --json-output=/out/results.json)
if [ -n "${BASE_SHA:-}" ]; then
  # Only findings that are not already on the base commit.
  args+=(--baseline-commit "$BASE_SHA")
fi

code=0
# The repository is owned by another user inside the container; let git read it.
docker run --rm -v "$PWD:/src" -v "$OUT:/out" -w /src \
  -e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0='*' \
  "$IMAGE" semgrep "${args[@]}" || code=$?
# Without --error, semgrep exits 0 with findings; anything else is a scan error.
if [ "$code" -ne 0 ]; then
  echo "::error::semgrep failed with exit code $code"
  exit "$code"
fi

total=$(jq '.results | length' "$OUT/results.json")
blocking=$(jq '[.results[] | select(.extra.severity == "ERROR")] | length' "$OUT/results.json")
{
  echo "### Code scan (Semgrep)"
  if [ -n "${BASE_SHA:-}" ]; then
    echo "Findings this change introduces: $total ($blocking errors)."
  else
    echo "Findings in the code: $total ($blocking errors)."
  fi
  if [ "$total" -gt 0 ]; then
    echo
    echo '| Severity | Where | Rule | What |'
    echo '|---|---|---|---|'
    jq -r '.results[] | "| \(.extra.severity) | `\(.path):\(.start.line)` | \(.check_id | split(".") | last) | \(.extra.message | gsub("\n"; " ") | gsub("\\|"; "/") | .[0:200]) |"' \
      "$OUT/results.json"
  fi
} >>"$SUMMARY"

# Each finding as an annotation on the file and line.
jq -r '.results[] | "::\(if .extra.severity == "ERROR" then "error" else "warning" end) file=\(.path),line=\(.start.line),title=\(.check_id | split(".") | last)::\(.extra.message | gsub("\n"; " "))"' \
  "$OUT/results.json"

if [ -n "${BASE_SHA:-}" ] && [ "$blocking" -gt 0 ]; then
  echo "::error::This change adds $blocking security findings; see the annotations or the job summary."
  exit 1
fi
