#!/usr/bin/env bash
#
# Looks for the tricks used to plant malware in this repository in November 2026 (see the incident report):
#   - hidden "init" scripts run by "node init &&" in npm scripts;
#   - code hidden after a long run of spaces, or on one very long line, in config files;
#   - config files that load child_process or build `require` at run time;
#   - Windows (CRLF) line endings, which hide whole-file rewrites in diffs;
#   - VS Code tasks that run automatically when the folder is opened;
#   - the attacker's server address.
#
# It only reads files tracked by git and never runs any project code. Exit status 1 means something was found.

set -uo pipefail

cd "$(git rev-parse --show-toplevel)"

problems=0

report() {
  echo "::error::$1"
  problems=$((problems + 1))
}

# Tracked files, excluding dependencies and this script (which names the patterns it looks for).
files() {
  git ls-files -z | tr '\0' '\n' | grep -vE '(^|/)(node_modules|vendor)/' | grep -vx '.github/scripts/check-suspicious-code.sh'
}

# Source and config files where code could hide.
code_files() {
  files | grep -E '\.(js|mjs|cjs|jsx|ts|tsx|php|sh|ya?ml)$|(^|/)(package|composer|tsconfig)\.json$'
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

if [ "$problems" -gt 0 ]; then
  echo
  echo "Found $problems suspicious item(s). Do not run npm, composer or the app from this commit until each one is explained."
  exit 1
fi

echo
echo "No suspicious code found."
