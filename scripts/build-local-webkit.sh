#!/usr/bin/env bash
# Optional, machine-local variant of the existing Linux release. Keep the portable
# launcher and runtime as a fallback. Never sign or publish this variant.
set -euo pipefail
repo=$(cd -- "$(dirname "$0")/.." && pwd)
release="$repo/src-tauri/target/appimage-ubuntu/release"
bundle="$release/bundle/appimage"
input=("$bundle"/StormDesk_*_amd64.AppImage)
output="$bundle/StormDesk-local.AppImage"
if [[ ! -x "${input[0]}" || ! -x "$release/stormdesk" || ${#input[@]} != 1 ]]; then
  echo "Build one unmodified amd64 AppImage with scripts/build-appimage.sh first" >&2
  exit 1
fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
offset=$("${input[0]}" --appimage-offset)
unsquashfs -no-progress -processors 4 -offset "$offset" -dest "$tmp/root" "${input[0]}" >/dev/null
# linuxdeploy sets a relative RUNPATH. Use the same executable before that
# packaging step to allow the host GTK, WebKit and graphics libraries to agree.
mkdir "$tmp/root/usr/system"
cp "$release/stormdesk" "$tmp/root/usr/system/stormdesk"
mv "$tmp/root/AppRun" "$tmp/root/AppRun.bundled"
cat >"$tmp/root/AppRun" <<'RUN'
#!/usr/bin/env bash
set -eu
dir=$(dirname "$(readlink -f "$0")")
app="$dir/usr/system/stormdesk"
if [[ ${WD_BUNDLED_WEBKIT:-0} != 1 && -n ${WAYLAND_DISPLAY:-} ]] &&
   libs=$(LC_ALL=C ldd "$app" 2>&1) && [[ $libs != *"not found"* && $libs == *libwebkit2gtk-4.1* ]]; then
  export WD_PREFER_GPU=${WD_PREFER_GPU:-1}
  exec "$app" "$@"
fi
exec "$dir/AppRun.bundled" "$@"
RUN
chmod 755 "$tmp/root/AppRun"
head -c "$offset" "${input[0]}" >"$tmp/local"
mksquashfs "$tmp/root" "$tmp/data" -noappend -no-progress -all-root -comp zstd -processors 4 >/dev/null
cat "$tmp/data" >>"$tmp/local"
chmod 755 "$tmp/local"
WD_BUNDLED_WEBKIT=1 APPIMAGE_EXTRACT_AND_RUN=1 "$tmp/local" --version
WAYLAND_DISPLAY=wayland-1 APPIMAGE_EXTRACT_AND_RUN=1 "$tmp/local" --version
mv "$tmp/local" "$output"
echo "$output"
