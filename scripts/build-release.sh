#!/usr/bin/env bash
# Build the release assets for one version: what bucket/autocat-scan.json (Scoop),
# Formula/autocat-scan.rb (Homebrew) and the README's `npx <tarball>` line download.
#
#   scripts/build-release.sh            # version from package.json
#   scripts/build-release.sh 1.0.2      # or explicit
#
# Output, in dist/:
#   autocat-mcp-<v>.zip      Scoop — one top folder, kept by extract_dir in the manifest
#   autocat-mcp-<v>.tar.gz   Homebrew — one top folder, standard formula source
#   autocat-mcp-<v>.tgz      npm pack — `npx -y <url>` with no registry
#   SHA256SUMS               the three hashes, plus <asset>.sha256 for Scoop autoupdate
#
# Only git-tracked files are packaged, and bucket/ + Formula/ are left out: the
# manifests are install metadata, not part of the program, and the formula's hash
# cannot be inside the archive it hashes.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

VERSION="${1:-$(node -p "require('./package.json').version")}"
NAME="autocat-mcp-$VERSION"
DIST="$ROOT/dist"
BUILD="$ROOT/build"
STAGE="$BUILD/$NAME"

if ! command -v zip >/dev/null; then
  echo "zip is required (apt install zip / brew install zip)" >&2
  exit 1
fi

rm -rf "$DIST" "$STAGE"
mkdir -p "$DIST" "$STAGE"

# Tracked files, minus the install metadata directories.
mapfile -t FILES < <(git ls-files | grep -v -E '^(bucket/|Formula/|dist/|build/)' || true)
if [ "${#FILES[@]}" -eq 0 ]; then
  echo "no tracked files to package" >&2
  exit 1
fi

for f in "${FILES[@]}"; do
  mkdir -p "$STAGE/$(dirname "$f")"
  cp -p "$f" "$STAGE/$f"
done

# A rogue node_modules or dist inside the stage would change the hash for no reason.
test ! -e "$STAGE/node_modules" || { echo "stage has node_modules" >&2; exit 1; }

(cd "$BUILD" && zip -qr -X "$DIST/$NAME.zip" "$NAME")
tar -czf "$DIST/$NAME.tar.gz" -C "$BUILD" "$NAME"
npm pack --silent --pack-destination "$DIST" >/dev/null

(cd "$DIST" && sha256sum "$NAME.zip" "$NAME.tar.gz" "$NAME.tgz" | tee SHA256SUMS)
for asset in "$NAME.zip" "$NAME.tar.gz" "$NAME.tgz"; do
  (cd "$DIST" && sha256sum "$asset" | awk '{print $1"  "$2}' > "$asset.sha256")
done

echo
echo "assets in dist/ — upload all six files to the $VERSION release:"
ls -1 "$DIST" | sed 's/^/  /'
