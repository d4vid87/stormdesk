#!/usr/bin/env bash
# Only use on a trusted local build. Extraction runs the AppImage runtime.
set -euo pipefail
if [[ $# != 1 || ! -f "$1" || ! -x "$1" ]]; then
  echo "Expected exactly one executable AppImage from this build." >&2
  exit 1
fi
scripts=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
image=$(realpath -- "$1")
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
cd "$work"
unset APPIMAGE_EXTRACT_AND_RUN
"$image" --appimage-extract >/dev/null
python3 "$scripts/verify-appimage-audio.py" squashfs-root
# A bundled Jammy client shadows the system library required by newer Mesa.
if [[ -e squashfs-root/usr/lib/libwayland-client.so.0 || -L squashfs-root/usr/lib/libwayland-client.so.0 ]]; then
  echo "Unexpected bundled Wayland client can prevent WebKit startup." >&2
  exit 1
fi
