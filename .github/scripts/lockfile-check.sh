#!/usr/bin/env bash
#
# Lockfile check. A tampered lockfile is a known way to slip malicious code into a build, so every package must:
#   package-lock.json  download from the official npm registry over https, carry an integrity hash (npm refuses a
#                      changed download), and download the package its entry names, so an entry cannot quietly point
#                      at a different package;
#   composer.lock      download from GitHub over https (the source Packagist lists for every package we use).
#
# It only reads the lockfiles and never runs npm or composer. Needs jq.
# Usage: bash .github/scripts/lockfile-check.sh   (from anywhere in the repository; checks every tracked lockfile)

set -uo pipefail

cd "$(git rev-parse --show-toplevel)"

problems=0

report() {
  echo "::error file=$1,title=Lockfile::$2"
  problems=$((problems + 1))
}

while IFS= read -r lock; do
  echo "$lock"
  while IFS=$'\t' read -r entry problem; do
    report "$lock" "$entry: $problem"
  done < <(jq -r --arg npm 'https://registry.npmjs.org/' '
    .packages // {} | to_entries[]
    | select(.key != "")
    # Packages shipped inside another package come with it and have no download of their own.
    | select(.value.inBundle != true)
    | .key as $key | .value as $p
    | ($p.name // ($key | sub(".*node_modules/"; ""))) as $name
    | if ($p.link == true) then [$key, "links to a local folder (\($p.resolved // "?"))"]
      elif ($p.resolved == null) then [$key, "no download URL (git, file or local dependency)"]
      elif ($p.resolved | startswith($npm) | not) then [$key, "downloads from \($p.resolved)"]
      elif (($p.resolved | ltrimstr($npm) | sub("/-/.*"; "") | gsub("%2[fF]"; "/")) != $name)
        then [$key, "entry is \($name) but downloads \($p.resolved)"]
      elif ($p.integrity == null) then [$key, "no integrity hash"]
      else empty end
    | @tsv' "$lock")
  total=$(jq '[.packages // {} | to_entries[] | select(.key != "")] | length' "$lock")
  echo "  $total packages checked"
done < <(git ls-files '*package-lock.json' | grep -vE '(^|/)node_modules/')

while IFS= read -r lock; do
  echo "$lock"
  while IFS=$'\t' read -r entry problem; do
    report "$lock" "$entry: $problem"
  done < <(jq -r --arg api 'https://api.github.com/' --arg codeload 'https://codeload.github.com/' \
    --arg github 'https://github.com/' '
    (.packages // []) + (."packages-dev" // []) | .[]
    | .name as $name
    | if (.dist.url == null and .source.url == null) then [$name, "no download URL (path or local package)"]
      elif (.dist.url != null and ((.dist.url | startswith($api)) or (.dist.url | startswith($codeload)) | not))
        then [$name, "downloads from \(.dist.url)"]
      elif (.source.url != null and (.source.url | startswith($github) | not))
        then [$name, "source is \(.source.url)"]
      elif ((.dist.reference // .source.reference // "") | test("^[0-9a-f]{40}$") | not)
        then [$name, "not pinned to a commit"]
      else empty end
    | @tsv' "$lock")
  total=$(jq '(.packages // []) + (."packages-dev" // []) | length' "$lock")
  echo "  $total packages checked"
done < <(git ls-files '*composer.lock' | grep -vE '(^|/)vendor/')

if [ "$problems" -gt 0 ]; then
  echo
  echo "Found $problems lockfile problem(s). Do not install from this commit until each one is explained."
  exit 1
fi

echo
echo "Every package comes from the official registry, pinned."
