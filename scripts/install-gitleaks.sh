#!/usr/bin/env bash
# Downloads a pinned Gitleaks release, checks its SHA-256 against the release's checksum file, and installs it.
set -euo pipefail
VERSION="${GITLEAKS_VERSION:-8.30.1}"
ARCH="$(uname -m)"
case "$ARCH" in
  x86_64) ARCH=x64 ;;
  aarch64|arm64) ARCH=arm64 ;;
  *) echo "Unsupported architecture: $ARCH" >&2; exit 1 ;;
esac
OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
FILE="gitleaks_${VERSION}_${OS}_${ARCH}.tar.gz"
BASE="https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
curl -fsSL -o "$TMP/$FILE" "$BASE/$FILE"
curl -fsSL -o "$TMP/checksums.txt" "$BASE/gitleaks_${VERSION}_checksums.txt"
(cd "$TMP" && grep " ${FILE}\$" checksums.txt | sha256sum -c -)
tar -xzf "$TMP/$FILE" -C "$TMP" gitleaks
DEST="${GITLEAKS_DEST:-/usr/local/bin}"
if [ -w "$DEST" ]; then install -m 0755 "$TMP/gitleaks" "$DEST/gitleaks"; else sudo install -m 0755 "$TMP/gitleaks" "$DEST/gitleaks"; fi
"$DEST/gitleaks" version
