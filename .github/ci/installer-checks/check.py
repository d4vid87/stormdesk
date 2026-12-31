"""Disposable GitHub-hosted runner only. Test the binaries downloaded by users."""
import ctypes
import hashlib
import json
import os
from pathlib import Path
import platform
import plistlib
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

if (os.environ.get("GITHUB_ACTIONS") != "true"
        or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted"
        or os.environ.get("GITHUB_REPOSITORY") != "d4vid87/stormdesk"
        or os.environ.get("GITHUB_REF") != "refs/heads/verify/published-installers-4150"):
    sys.exit("Only run on disposable installer-check runners")
assert __debug__
kind = os.environ["BUNDLE"]
arch = {"x86_64": "amd64", "amd64": "amd64", "arm64": "arm64", "aarch64": "arm64"}[platform.machine().lower()]
print("Testing", kind, platform.system(), arch, flush=True)
manifest = json.loads(Path(__file__).with_name("packages.json").read_text())
root = Path(tempfile.mkdtemp(dir=os.environ["RUNNER_TEMP"]))
app = "io.github.davidmay87.stormdesk"
if kind == "dmg":
    profile = Path.home() / "Library" / "Application Support" / app
elif kind == "deb":
    profile = Path.home() / ".config" / app
else:
    profile = Path(os.environ["APPDATA"]) / app

def run(*args, **kwargs):
    return subprocess.run(list(map(str, args)), check=True, timeout=900, **kwargs)

def fetch(version, name):
    url = f"https://github.com/d4vid87/stormdesk/releases/download/v{version}/{name}"
    target = root / name
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=90) as response, target.open("wb") as out:
                shutil.copyfileobj(response, out)
            break
        except OSError:
            if attempt == 2:
                raise
            time.sleep(3)
    with target.open("rb") as file:
        assert hashlib.file_digest(file, "sha256").hexdigest() == manifest[name], name
    print("PASS published digest", name, flush=True)
    return target

def install(version):
    suffix = {"dmg":"universal.dmg", "msi":"x64_en-US.msi", "nsis":"x64-setup.exe", "deb":arch + ".deb"}[kind]
    installer = fetch(version, f"StormDesk_{version}_{suffix}")
    if kind == "deb":
        run("sudo", "apt-get", "install", "-qq", "-y", "--no-install-recommends", installer)
        binary = Path("/usr/bin/stormdesk")
        assert run("dpkg-query", "-W", "-f=${Version}", "storm-desk", capture_output=True, text=True).stdout == version
    elif kind == "dmg":
        mount = root / "image"
        run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, installer)
        try:
            dest = root / "Applications" / "StormDesk.app"
            if dest.exists():
                dest.rename(root / "previous.app")
            run("ditto", mount / "StormDesk.app", dest)
        finally:
            run("hdiutil", "detach", mount)
        with (dest / "Contents/Info.plist").open("rb") as stream:
            info = plistlib.load(stream)
        assert info["CFBundleShortVersionString"] == version and info["CFBundleIdentifier"] == app
        binary = dest / "Contents/MacOS/stormdesk"
    elif kind == "msi":
        run("msiexec.exe", "/i", installer, "/qn", "/norestart")
        binary = Path(os.environ["ProgramFiles"]) / "StormDesk/stormdesk.exe"
    else:
        binary = root / "NSIS" / "stormdesk.exe"
        run(installer, "/S", "/D=" + str(binary.parent))
    assert binary.is_file(), binary
    print("PASS install", version, binary.name, flush=True)
    return binary

def window(pid):
    if kind == "deb":
        windows = run("xwininfo","-root","-tree",capture_output=True,text=True).stdout
        return '"StormDesk' in windows
    if kind == "dmg":
        cg = ctypes.CDLL("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics")
        cf = ctypes.CDLL("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")
        p = ctypes.c_void_p
        cg.CGWindowListCopyWindowInfo.restype = p
        cf.CFArrayGetCount.argtypes = [p]
        cf.CFArrayGetValueAtIndex.argtypes = [p,ctypes.c_long]
        cf.CFArrayGetValueAtIndex.restype = p
        cf.CFDictionaryGetValue.argtypes = [p,p]
        cf.CFDictionaryGetValue.restype = p
        cf.CFNumberGetValue.argtypes = [p,ctypes.c_int,p]
        def field(w, name):
            n = ctypes.c_int()
            v = cf.CFDictionaryGetValue(w, p.in_dll(cg, name))
            if v and cf.CFNumberGetValue(v, 3, ctypes.byref(n)):
                return n.value
        wins = cg.CGWindowListCopyWindowInfo(1,0)
        if not wins:
            return False
        try:
            for i in range(cf.CFArrayGetCount(wins)):
                w = cf.CFArrayGetValueAtIndex(wins, i)
                if field(w, "kCGWindowOwnerPID") == pid and field(w, "kCGWindowLayer") == 0:
                    return True
        finally:
            cf.CFRelease(p(wins))
        return False
    command = f"(Get-Process -Id {pid}).MainWindowHandle -ne 0"
    return run("powershell", "-NoProfile", "-Command", command, capture_output=True, text=True).stdout.strip() == "True"

def check(binary, version, home, gui):
    old = version == "4.15.0"
    if old:
        home.mkdir(parents=True,exist_ok=True)
        config = home / "config.json"
        assert not config.exists()
        config.write_text(json.dumps({"settings":{"legacyLanAccess":False,"httpPort":18088,
            "units":"metric","stationSource":"ecowitt","stationName":"Test Orchard","stationId":"42",
            "rules":[],"nearbyStations":[],"nearbyMetar":[]}}))
    args = [binary] if gui else [binary,"--headless"]
    env = dict(os.environ, WD_DATA_DIR=str(home), WEBKIT_DISABLE_DMABUF_RENDERER="1", LIBGL_ALWAYS_SOFTWARE="1")
    def get(path):
        with urllib.request.urlopen("http://127.0.0.1:18088"+path,timeout=5) as r:
            return r.read()
    def read(path):
        return json.loads(get(path))
    process = subprocess.Popen(args, env=env)
    try:
        for i in range(90):
            assert process.poll() is None, process.returncode
            try:
                if read("/health")["version"] == version:
                    break
            except OSError:
                pass
            time.sleep(.5)
        else:
            raise RuntimeError("Installed server did not report the expected version")
        public = read("/config-public")["settings"]
        assert public["stationName"]=="Test Orchard" and public["units"]=="metric" and public["stationSource"]=="ecowitt"
        assert b"StormDesk" in get("/")
        if not old:
            # Windows builds embed the checkout with CRLF. Pin each platform's
            # exact bytes, including all line endings, without normalizing responses.
            windows = platform.system() == "Windows"
            assert b"initStationScreen" in get("/js/station-screen.js")
            assert b"--station-ready" in get("/station/weather.css")
            assert hashlib.sha256(get("/station/weather.css")).hexdigest() == (
                "8f1a31fbbadc2aaf2f90fcbc5f77820baa2b2e63df4a00e7883e730edf606bd8" if windows else
                "8a0f78f2e42b8a91f19e0bb247cc622af24bb65946038e14711f84972f73db24"
            )
            assert hashlib.sha256(get("/station/index.js")).hexdigest() == (
                "0d54ffc0df8f0355d4db5690b34647ef20be7adbe128db1869c1b10b3b6628ff" if windows else
                "b38c12eead0ca5e8ae7a1847c20f7944f3f681ae3cc3bbc58d797438837b5ab5"
            )
            assert hashlib.sha256(get("/js/app.js")).hexdigest() == (
                "073af2b5d89a0eb5c5e911e0b0df89b32b175c3d567da71b9acb4d01f48bc5cf" if windows else
                "bf9a2528fc6acf8201274b00d36b087d7112e3a3a2756c3a2fec2480084d966e"
            )
            boot = get("/js/boot.js")
            assert b"build=4151" in boot and hashlib.sha256(boot).hexdigest() == (
                "664190c039e6a300fa0ef8a890a0939f406e2e2f4ce0afe3405f2eeeedf37ef6" if windows else
                "c12b84aede7fe5a236e76dc8cf40cb1bf3b0873406bdf6e5fea30a4b2822c90e"
            )
            print("PASS installed Station stylesheet, history interaction and build match 4.15.1", flush=True)
            assert any(r[7] == 20 for r in read("/history/tuples?hours=1")["obs"])
            print("PASS prior profile and archive retained after upgrade", flush=True)
        fahrenheit = 68 if old else 77
        assert get(f"/ingest?ID=42&tempf={fahrenheit}&humidity=52&windspeedmph=12").strip()==b"success"
        time.sleep(3)
        api = read("/api/v1")
        assert api["version"] == version and api["current"]["temp"] == (20 if old else 25)
        assert api["current"]["humidity"] == 52 and api["station"]["source"] == "ecowitt"
        print("PASS installed server and observation",version, flush=True)
        if gui:
            time.sleep(22)
            assert process.poll() is None and window(process.pid), "Native application window missing"
            print("PASS native window still open after startup", version, flush=True)
    finally:
        if process.poll() is None:
            process.terminate()
            process.wait(timeout=20)
        time.sleep(3)

if kind == "deb":
    for v in ("4.15.0","4.15.1"):
        browser = fetch(v, f"StormDesk_v{v}_browser_{arch}.tar.gz")
        with (root / "browser").open("wb") as stream:
            run("tar","-xOf",browser,"./stormdesk", stdout=stream)
        (root / "browser").chmod(0o700)
        check(root / "browser", v, root / "browser-profile", False)
for v in ("4.15.0","4.15.1"):
    check(install(v), v, profile, True)
