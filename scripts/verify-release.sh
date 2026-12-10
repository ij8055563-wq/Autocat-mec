#!/usr/bin/env bash
# Check a published release against the manifests in this repository: every asset
# answers 200 at the URL Scoop/Homebrew/README use, and the SHA256 the installers
# check is the SHA256 of what the download actually returns.
#
#   scripts/verify-release.sh          # package.json version
#   scripts/verify-release.sh 1.0.2
#
# Needs network and python3 (to read the manifest values). Changes nothing.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

VERSION="${1:-$(node -p "require('./package.json').version")}"
NAME="autocat-mcp-$VERSION"
BASE="https://github.com/ij8055563-wq/Autocat-mec/releases/download/v$VERSION"

zip_hash=$(python3 -c "import json;print(json.load(open('bucket/autocat-scan.json'))['hash'])")
tar_hash=$(python3 -c "import re;print(re.search(r'sha256 \"([0-9a-f]{64})\"', open('Formula/autocat-scan.rb').read()).group(1))")
zip_url=$(python3 -c "import json;print(json.load(open('bucket/autocat-scan.json'))['url'])")

fail=0
check() {
  local url="$1" expected="$2" label="$3"
  local code actual
  code=$(curl -sIL -o /dev/null -w '%{http_code}' "$url")
  actual=$(curl -sL "$url" | sha256sum | cut -d' ' -f1)
  if [ "$code" = "200" ] && [ "$actual" = "$expected" ]; then
    echo "ok    $label  HTTP $code  $actual"
  else
    echo "FAIL  $label  HTTP $code  expected $expected got $actual" >&2
    fail=1
  fi
}

echo "release v$VERSION at $BASE"
# The manifest itself must point at this version, not a previous one.
case "$zip_url" in *"/v$VERSION/"*) echo "ok    manifest url points at v$VERSION" ;; *)
  echo "FAIL  manifest url is $zip_url" >&2; fail=1 ;; esac

check "$BASE/$NAME.zip" "$zip_hash" "Scoop zip"
check "$BASE/$NAME.tar.gz" "$tar_hash" "Homebrew tar.gz"

# npx tarball: hash is whatever the release's SHA256SUMS asset says.
tgz_expected=$(curl -sL "$BASE/SHA256SUMS" | awk -v n="$NAME.tgz" '$2==n{print $1}')
if [ -n "$tgz_expected" ]; then
  check "$BASE/$NAME.tgz" "$tgz_expected" "npx tgz"
else
  echo "FAIL  no SHA256SUMS asset on the release" >&2; fail=1
fi

[ "$fail" -eq 0 ] && echo "all assets match the manifests" || { echo "release does not match" >&2; exit 1; }
