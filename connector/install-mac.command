#!/bin/bash
# Double-click to set up Margins on a Mac.
cd "$(dirname "$0")"
NODE="$(command -v node || true)"
for p in /opt/homebrew/bin/node /usr/local/bin/node; do [ -z "$NODE" ] && [ -x "$p" ] && NODE="$p"; done
if [ -z "$NODE" ]; then
  echo "Margins needs Node.js. Install the LTS version from https://nodejs.org, then double-click this file again."
  read -n 1 -s -r -p "Press any key to close."; exit 1
fi
"$NODE" install.js "$@"
read -n 1 -s -r -p "Press any key to close."
