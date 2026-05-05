#!/bin/bash
ARCH=$(uname -m)
set -euo pipefail

# Resolve script directory
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# Determine output name based on architecture
OUTPUT="mac_subprocess_${ARCH}"

echo "Building Swift subprocess for arch: ${ARCH} -> ${OUTPUT}"

# Compile all Swift sources in this directory
swiftc -emit-executable -o "${OUTPUT}" *.swift
chmod +x "${OUTPUT}"

# Optional: convenience symlink for local dev
# Point generic name to the arch-specific output
if [ -e mac_subprocess ] || [ -L mac_subprocess ]; then
  rm -f mac_subprocess
fi
ln -s "${OUTPUT}" mac_subprocess

echo "Built ${SCRIPT_DIR}/${OUTPUT} and created symlink mac_subprocess -> ${OUTPUT}"
