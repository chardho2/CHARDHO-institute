#!/usr/bin/env bash
# Build the two uploadable WordPress ZIPs. Run from anywhere.
set -euo pipefail
cd "$(dirname "$0")"

VERSION="1.0.0"
rm -rf releases
mkdir -p releases

zip -rq "releases/chardho-core-${VERSION}.zip" chardho-core \
  -x '*.DS_Store' '*/.git/*'
zip -rq "releases/chardho-aspire-${VERSION}.zip" chardho-aspire \
  -x '*.DS_Store' '*/.git/*'

ls -lh releases
