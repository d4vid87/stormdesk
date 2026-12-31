"""Check bundled audio components without loading or executing them."""

import os
from pathlib import Path
import stat
import sys


PLUGINS = {
    "libgstapp.so",
    "libgstaudioconvert.so",
    "libgstaudioresample.so",
    "libgstautodetect.so",
    "libgstcoreelements.so",
    "libgstpulseaudio.so",
}
SCANNER = "gst-plugin-scanner"


def valid(path, root):
    try:
        target = path.resolve(strict=True)
        if root not in target.parents:
            return False
        info = target.stat()
        if not stat.S_ISREG(info.st_mode):
            return False
        if path.name == SCANNER:
            return os.access(target, os.X_OK)
        return bool(info.st_size and info.st_mode & 0o444 and os.access(target, os.R_OK))
    except (OSError, RuntimeError):
        return False


def main():
    if len(sys.argv) != 2:
        print("Usage: verify-appimage-audio.py APPDIR", file=sys.stderr)
        return 2
    try:
        root = Path(sys.argv[1]).resolve(strict=True)
        if not sys.argv[1] or not root.is_dir():
            raise NotADirectoryError
    except (OSError, RuntimeError):
        print(f"Invalid AppDir: {sys.argv[1]!r}", file=sys.stderr)
        return 2

    # These must match the paths selected at AppImage startup in main.rs.
    audio = root / "usr/lib/stormdesk"
    plugins = audio / "gstreamer-1.0"
    missing = {name for name in PLUGINS if not valid(plugins / name, root)}
    if not valid(audio / SCANNER, root):
        missing.add(SCANNER)

    for name in sorted(missing):
        print(f"Missing or invalid bundled component: {name}", file=sys.stderr)
    if missing:
        return 1
    print("AppImage audio packaging preflight passed (packaging only).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
