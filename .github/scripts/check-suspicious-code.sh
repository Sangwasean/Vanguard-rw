#!/usr/bin/env bash
#
# Looks for the tricks used to plant malware in this repository in November 2026 (see the incident report):
#   - hidden "init" scripts run by "node init &&" in npm scripts;
#   - code hidden after a long run of spaces, or on one very long line, in config files;
#   - config files that load child_process or build `require` at run time;
#   - Windows (CRLF) line endings, which hide whole-file rewrites in diffs;
#   - VS Code tasks that run automatically when the folder is opened;
#   - the attacker's server address.
# And for the tricks used against other projects, or that could be used against this one:
#   - addresses of services that receive stolen data, and loaders that fetch code from a blockchain;
#   - scripts hidden under font or other non-script extensions;
#   - env files and private keys committed to git;
#   - workflows that run unknown files, use unpinned actions, broad permissions, or untrusted text inside shell commands;
#   - web addresses in pipeline files that are not on the list below.
#
# It only reads files tracked by git and never runs any project code. Exit status 1 means something was found.
#
# CI runs main's copy of this script, so a branch cannot loosen it for itself: a change here takes effect only once
# it is reviewed and merged. Run it locally from the repository root: bash .github/scripts/check-suspicious-code.sh

set -uo pipefail

# --- This repository's lists ------------------------------------------------------------------------------------------

# Every workflow file this repository should have. Anything else in .github/workflows fails.
ALLOWED_WORKFLOWS='checks.yml'
# The only secrets workflows may use. Add deploy secrets here, in their own reviewed change, when CI starts deploying.
ALLOWED_SECRETS='GITHUB_TOKEN'
# The only web addresses pipeline files (.github, package.json, composer.json) may contain.
ALLOWED_HOSTS='localhost 127.0.0.1 0.0.0.0 github.com api.github.com codeload.github.com registry.npmjs.org osv.dev packagist.org repo.packagist.org getcomposer.org www.schemastore.org'

# ----------------------------------------------------------------------------------------------------------------------

cd "$(git rev-parse --show-toplevel)"

problems=0

report() {
  echo "::error::$1"
  problems=$((problems + 1))
}

SELF='.github/scripts/check-suspicious-code.sh'

# Tracked files, excluding dependencies.
all_files() {
  git ls-files -z | tr '\0' '\n' | grep -vE '(^|/)(node_modules|vendor)/'
}

# The same, without this script, which names the patterns it looks for.
files() {
  all_files | grep -vxF "$SELF"
}

# Source and config files where code could hide, this script included.
code_files() {
  all_files | grep -E '\.(js|mjs|cjs|jsx|ts|tsx|php|sh|ya?ml)$|(^|/)(package|composer|tsconfig)\.json$'
}

# Files allowed to have very long lines, with the reason.
#   backend/resources/views/welcome.blade.php: Laravel's default welcome page inlines Tailwind's CSS on one line.
LONG_LINE_ALLOWED='^backend/resources/views/welcome\.blade\.php$'

echo "1. Files named 'init'"
while IFS= read -r file; do
  report "$file: a file named 'init' was used to hide malware. Remove it, or rename it to say what it does."
done < <(files | grep -E '(^|/)init$')

echo "2. npm and composer scripts"
while IFS= read -r file; do
  hooks=$(grep -nE '"(preinstall|install|postinstall|prepare|prepack|postpack)"[[:space:]]*:' "$file")
  [ -n "$hooks" ] && report "$file: install-time scripts run on every npm install: $hooks"
  runs=$(grep -nE '"(dev|build|start|test|lint|typecheck|pre[a-z]+|post[a-z]+)"[[:space:]]*:[[:space:]]*"[^"]*(node [^-]|curl |wget |bash -c|sh -c|powershell|base64)' "$file")
  [ -n "$runs" ] && report "$file: an npm script runs a file or downloads something: $runs"
done < <(files | grep -E '(^|/)package\.json$')
while IFS= read -r file; do
  runs=$(grep -nE '(curl |wget |base64|eval\(|node [^-])' "$file")
  [ -n "$runs" ] && report "$file: a composer script runs a file or downloads something: $runs"
done < <(files | grep -E '(^|/)composer\.json$')

echo "3. Code hidden on long lines or after long runs of spaces"
while IFS= read -r hit; do
  report "$hit. Check it for hidden code: the November payload sat far to the right of normal-looking code."
done < <(code_files | while IFS= read -r file; do
  [ -f "$file" ] || continue
  if ! echo "$file" | grep -qE "$LONG_LINE_ALLOWED"; then
    awk -v f="$file" 'length($0) > 1000 { printf "%s:%d: line is %d characters long\n", f, FNR, length($0); exit }' "$file"
  fi
  awk -v f="$file" '/[ \t]{150,}[^ \t\r]/ { printf "%s:%d: code follows a long run of spaces\n", f, FNR; exit }' "$file"
done)

echo "4. Config files that start processes or load code at run time"
while IFS= read -r file; do
  hits=$(grep -nE 'child_process|createRequire|eval\(|new Function\(|require\(\s*[^"'"'"' ]' "$file")
  [ -n "$hits" ] && report "$file: config files should not start processes or load code at run time: $hits"
done < <(files | grep -E '(^|/)[^/]*\.config\.(js|mjs|cjs|ts)$')

echo "5. Windows (CRLF) line endings"
while IFS= read -r file; do
  report "$file: has Windows (CRLF) line endings, which hide the real change in diffs. Convert it to LF."
done < <(git ls-files --eol | awk '$1 == "i/crlf" || $1 == "i/mixed" { print $NF }' | grep -vE '(^|/)(node_modules|vendor)/')

echo "6. VS Code tasks that run on their own"
while IFS= read -r file; do
  grep -q 'folderOpen' "$file" && report "$file: a VS Code task runs automatically when the folder is opened."
done < <(files | grep -E '(^|/)\.vscode/tasks\.json$')
while IFS= read -r file; do
  grep -q 'task.allowAutomaticTasks' "$file" && report "$file: turns on automatic VS Code tasks."
done < <(files | grep -E '(^|/)\.vscode/settings\.json$')

echo "7. Known attacker addresses"
while IFS= read -r file; do
  report "$file: contains the attacker's server address from the November incident."
done < <(files | while IFS= read -r file; do [ -f "$file" ] && grep -lF '95.135.181.84' "$file"; done)

echo "8. Services that receive stolen data, and loaders that fetch code from a blockchain"
while IFS= read -r hit; do
  report "$hit: address of a service used to receive stolen data."
done < <(git grep -nIiE '[a-z0-9-]\.oast\.(fun|pro|live|site|online|me)([^a-z0-9-]|$)|(^|[^a-z0-9-])(interact|transfer)\.sh([^a-z0-9-]|$)|interactsh|webhook\.site|requestbin\.|pipedream\.net|burpcollaborator\.net|canarytokens\.|beeceptor\.com|hookbin\.com|pastebin\.com' \
  -- . ":!$SELF" ':!*/vendor/*' ':!*/node_modules/*' ':!*package-lock.json' ':!*composer.lock' || true)
while IFS= read -r hit; do
  report "$hit: code that loads a program from a blockchain transaction."
done < <(git grep -nIE 'ethplorer|eth_getTransactionByHash|getAddressTransactions|ethereum\.publicnode' \
  -- . ":!$SELF" ':!*/vendor/*' ':!*/node_modules/*' || true)

echo "9. Scripts hidden under other file types"
while IFS= read -r file; do
  report "$file: this extension has been used to hide JavaScript that node runs."
done < <(files | grep -E '\.(orc|woff3|ttf2|font)$')

echo "10. Env files and private keys"
while IFS= read -r file; do
  report "$file: env files, signing keys and credentials must not be in git. Remove it and change every secret in it."
done < <(files | grep -iE '(^|/)\.env(\.[^/]*)?$|\.(jks|keystore|p12|pfx|pem|key)$|(^|/)id_(rsa|ed25519|ecdsa)$|service[-_]?account[^/]*\.json$' \
  | grep -viE '\.(example|sample|template)$')

echo "11. Workflows"
workflows=$(files | grep -E '^\.github/workflows/[^/]+\.ya?ml$')
actions=$(files | grep -E '^\.github/actions/.+\.ya?ml$')
if [ -n "$workflows" ]; then
  for f in $workflows; do
    case " $ALLOWED_WORKFLOWS " in *" ${f##*/} "*) ;; *)
      report "$f: workflow not on the list in $SELF. Add it there in its own reviewed change." ;;
    esac
    grep -qE '^permissions:' "$f" || report "$f: no top-level 'permissions:' block. Set the smallest token permissions it needs."
  done
  while IFS= read -r hit; do
    report "$hit: only GitHub-hosted runners are allowed."
  done < <(grep -HnE '^[[:space:]]*runs-on:' $workflows \
    | grep -vE 'runs-on:[[:space:]]*["'"'"']?(ubuntu|windows|macos)-[a-z0-9.]+["'"'"']?[[:space:]]*(#.*)?$')
  while IFS= read -r hit; do
    case " $ALLOWED_SECRETS " in *" ${hit##*secrets.} "*) ;; *)
      report "$hit: secret not on the list in $SELF." ;;
    esac
  done < <(grep -HnoE 'secrets\.[A-Za-z0-9_]+' $workflows $actions)
  while IFS= read -r hit; do
    report "$hit: passes every secret at once. Name each secret the step needs."
  done < <(grep -HnE '^[^#]*(toJSON\([[:space:]]*secrets[[:space:]]*\)|secrets\[|secrets:[[:space:]]*inherit)' $workflows $actions)
  while IFS= read -r hit; do
    report "$hit: action not pinned to a full commit SHA. Use owner/repo@<sha> # vX.Y.Z, since a tag can be moved."
  done < <(grep -HnE '^[[:space:]]*(-[[:space:]]*)?uses:' $workflows $actions \
    | grep -vE 'uses:[[:space:]]*["'"'"']?\./' \
    | grep -vE 'uses:[[:space:]]*["'"'"']?docker://[^ ]+@sha256:[0-9a-f]{64}' \
    | grep -vE 'uses:[[:space:]]*["'"'"']?[^@ ]+@[0-9a-f]{40}([[:space:]"'"'"']|$)')
  while IFS= read -r hit; do
    report "$hit: pull_request_target runs with secrets on code from the pull request."
  done < <(grep -HnE '^[^#]*\bpull_request_target\b' $workflows)
  # Inside run: blocks, secrets and text people can type must go through env:. Expanded straight into the script,
  # a secret can leak and a branch name or PR title can run as code.
  while IFS= read -r hit; do
    report "$hit: secret or user-supplied text expanded inside run:. Pass it through env: instead."
  done < <(awk '
    FNR == 1 { inrun = 0 }
    {
      line = $0
      match(line, /^[ ]*/); indent = RLENGTH
      if (inrun && line !~ /^[ ]*$/ && indent <= runindent) inrun = 0
      if (line ~ /^[ ]*(- )?run:/) {
        inrun = 1; runindent = indent + (line ~ /^[ ]*- / ? 2 : 0)
        sub(/^[ ]*(- )?run:/, "", line)
      }
      if (inrun && line ~ /\$\{\{[^}]*(secrets\.|github\.event\.|github\.head_ref|inputs\.)/) print FILENAME ":" FNR ":" $0
    }' $workflows)
  while IFS= read -r hit; do
    report "$hit: script downloaded from the internet straight into a shell."
  done < <(grep -HnE '(curl|wget)[^|#]*\|[[:space:]]*(sudo[^|]*)?(ba|z)?sh\b' $workflows $actions)
fi

echo "12. Web addresses in pipeline files"
while IFS= read -r hit; do
  report "$hit: address not on the list in $SELF. A workflow or script that talks to a new server needs a reviewed change."
done < <(files | grep -E '^\.github/|(^|/)(package|composer)\.json$|^\.husky/' | while IFS= read -r f; do
  [ -f "$f" ] && grep -Iq . "$f" 2>/dev/null || continue
  # Comment lines are left out; every address on a line is checked.
  sed -E 's/(^|[[:space:]])#.*//; s|^[[:space:]]*//.*||' "$f" | grep -noE 'https?://[A-Za-z0-9.-]+' | while IFS= read -r m; do
    host=${m##*://}
    case " $ALLOWED_HOSTS " in *" $host "*) ;; *) echo "$f:${m%%:*}: $host" ;; esac
  done
done)

if [ "$problems" -gt 0 ]; then
  echo
  echo "Found $problems suspicious item(s). Do not run npm, composer or the app from this commit until each one is explained."
  exit 1
fi

echo
echo "No suspicious code found."
