#!/usr/bin/env bash
#
# Looks for passwords, tokens and keys with Gitleaks, using the rules in .gitleaks.toml. Secrets are redacted in the
# output.
#
#   secret-scan.sh <base-sha> <head-sha>   the commits between two points (CI)
#   secret-scan.sh --staged                what is about to be committed
#   secret-scan.sh --all                   the whole history, to see what needs changing
#
# Uses a local gitleaks if there is one (brew install gitleaks), otherwise the pinned Docker image.

set -euo pipefail

# gitleaks v8.30.1, pinned by digest so the image cannot change under us.
IMAGE='ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f'

cd "$(git rev-parse --show-toplevel)"

# CI passes main's copy of the rules, so a branch cannot loosen them for itself.
CONFIG=${GITLEAKS_CONFIG:-.gitleaks.toml}

run_gitleaks() {
  if [ -z "${CI:-}" ] && command -v gitleaks >/dev/null 2>&1; then
    gitleaks "$@"
  else
    # The repository is owned by another user inside the container; let git read it.
    docker run --rm -v "$PWD:/repo" -w /repo \
      -e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0='*' \
      "$IMAGE" "$@"
  fi
}

common=(--config "$CONFIG" --redact --no-banner --verbose --exit-code 1)
[ ! -f .gitleaksignore ] || common+=(--gitleaks-ignore-path .gitleaksignore)

case "${1:-}" in
  --staged)
    run_gitleaks git --pre-commit --staged "${common[@]}" .
    ;;
  --all)
    run_gitleaks git "${common[@]}" .
    ;;
  "" | -h | --help)
    sed -n '3,10p' "$0"
    exit 2
    ;;
  *)
    run_gitleaks git --log-opts="$1..${2:-HEAD}" "${common[@]}" .
    ;;
esac
