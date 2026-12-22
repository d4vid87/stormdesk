#!/usr/bin/env python3
"""Build release 4.14.2's narrated 30-second promo from real UI recordings.

Requires ffmpeg plus the optional media-tool environment (not app dependencies):
  uv run --with kokoro-onnx==0.6.1 --python 3.12 python scripts/build-release-promo.py
Uses existing local Kokoro-82M ONNX/tokenizer/af_heart voice assets. Never downloads
models or accesses an owner's browser profile. Run capture-release-promo.cjs first.
"""
import json
import os
from pathlib import Path
import subprocess
import wave
import shutil

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "shots/release-4140/promo"
STEM = "stormdesk-4140-promo"
SCENES = [
    ("welcome", 3.0, "Meet the StormDesk forecast planner.", "STORMDESK 4.14", "Forecast planner"),
    ("planner", 4.0, "Check your station readings and compare ten days of weather.", "Plan the next ten days", "Current readings stay above the forecast"),
    ("hours", 5.0, "Choose a day to see hourly temperatures, rain chances and wind from Tempest.", "Pick a day", "Explore the hourly forecast from your Tempest account"),
    ("learning", 5.0, "StormDesk learns from your station to adjust future highs and lows.", "A forecast that learns locally", "Daily adjustments use recent observations and matched model forecasts"),
    ("wall", 4.0, "After five quiet minutes, the wall display takes over.", "See the weather across the room", "Move the pointer or tap to return to your planner"),
    ("activity", 2.5, "Spot warnings and fresh readings.", "Follow changing conditions", "Example warning and simulated station activity"),
    ("radar", 3.0, "Track storms on HookEcho radar.", "Open HookEcho radar", "Recorded KFWS radar near Fort Worth, September 26, 2026"),
    ("outro", 3.5, "Get StormDesk at My Storm Desk dot com.", "GET STORMDESK", "mystormdesk.com"),
]
TRANSCRIPT = " ".join(scene[2] for scene in SCENES)


def run(*args):
    subprocess.run([str(x) for x in args], check=True)


def voice():
    import numpy as np
    from kokoro_onnx import Kokoro
    model = Path(os.environ.get("KOKORO_MODEL_DIR", Path.home() / ".cache/mimic/models/kokoro"))
    vocab = json.loads((model / "tokenizer.json").read_text())["model"]["vocab"]
    voices = WORK / "voices.npz"
    np.savez(voices, af_heart=np.fromfile(model / "voices/af_heart.bin", dtype=np.float32).reshape(-1, 1, 256))
    engine = Kokoro(str(model / "onnx/model.onnx"), str(voices), vocab_config={"vocab": vocab})
    for name, duration, text, _, _ in SCENES:
        samples, rate = engine.create(text.replace("HookEcho", "Hook Echo"), voice="af_heart", speed=0.95, lang="en-us")
        if not len(samples) or not np.isfinite(samples).all():
            raise ValueError("Narration must be non-empty and finite")
        with wave.open(str(WORK / f"voice-{name}.wav"), "wb") as target:
            target.setnchannels(1); target.setsampwidth(2); target.setframerate(rate)
            target.writeframes((np.clip(samples, -1, 1) * 32767).astype(np.int16).tobytes())
        print(json.dumps({"scene": name, "narration_seconds": len(samples) / rate, "scene_seconds": duration}), flush=True)
    (WORK / "narration.txt").write_text(TRANSCRIPT + "\n")


def timestamp(seconds):
    millis = round(seconds * 1000)
    return f"{millis // 3600000:02}:{millis // 60000 % 60:02}:{millis // 1000 % 60:02}.{millis % 1000:03}"


def build():
    metadata = json.loads((WORK / "scenes.json").read_text())
    if metadata["errors"]:
        raise RuntimeError(f"Capture errors: {metadata['errors']}")
    raw = {s["name"]: s for s in metadata["scenes"]}
    regular = "/usr/share/fonts/liberation/LiberationSans-Regular.ttf"
    bold = "/usr/share/fonts/liberation/LiberationSans-Bold.ttf"
    files, captions, elapsed = [], ["WEBVTT\n"], 0.0
    for name, duration, text, title, subtitle in SCENES:
        scene = dict(raw[name])
        clip = WORK / f"clip-{name}.mp4"
        titlefile, subfile = WORK / f"title-{name}.txt", WORK / f"subtitle-{name}.txt"
        titlefile.write_text(title); subfile.write_text(subtitle)
        ratio = duration / scene["duration"]
        source = f"setpts={ratio:.8f}*(PTS-STARTPTS),fps=30"
        picture = source + ",scale=-2:936,pad=1920:1080:(ow-iw)/2:82:color=0x080808"
        title_y, sub_y, title_size, sub_size = 20, 1040, 36, 19
        if name in ("welcome", "outro"):
            picture += ",drawbox=x=0:y=0:w=iw:h=ih:color=0x000000@0.80:t=fill"
            title_y, sub_y, title_size, sub_size = 425, 530, 67, 84
            xpos = "(w-text_w)/2"
        else:
            xpos = "332"
        picture += (
            f",drawtext=fontfile={bold}:textfile={titlefile}:fontcolor=0xffdc35:fontsize={title_size}:x={xpos}:y={title_y}"
            f",drawtext=fontfile={bold if name in ('welcome','outro') else regular}:textfile={subfile}:fontcolor=0xf1f6f7:fontsize={sub_size}:x={xpos}:y={sub_y}"
            ",drawbox=x=0:y=1074:w=1920:h=6:color=0x252525:t=fill"
            f",drawbox=x=0:y=1074:w={int(1920*(elapsed+duration)/30)}:h=6:color=0xffdc35:t=fill"
        )
        picture += f",drawtext=fontfile={regular}:text='DEMO WEATHER  /  STORMDESK':fontcolor=0xbdbdbd:fontsize=15:x=1540:y=1045"
        with wave.open(str(WORK / f"voice-{name}.wav"), "rb") as narration:
            voice_seconds = narration.getnframes() / narration.getframerate()
        tempo = max(1.0, voice_seconds / (duration - 0.28))
        audio = f"atempo={tempo:.6f},adelay=110:all=1,apad,atrim=0:{duration},afade=t=out:st={duration-0.08}:d=0.08"
        run("ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", scene["start"], "-t", scene["duration"], "-i", metadata["video"], "-i", WORK / f"voice-{name}.wav", "-filter_complex", f"[0:v]{picture}[v];[1:a]{audio}[a]", "-map", "[v]", "-map", "[a]", "-t", duration, "-c:v", "libx264", "-preset", "fast", "-threads", "6", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-ar", "48000", "-b:a", "160k", clip)
        files.append(clip)
        captions += [f"{timestamp(elapsed + 0.11)} --> {timestamp(min(elapsed + duration - 0.1, elapsed + 0.11 + voice_seconds / tempo))}\n{text}\n"]
        elapsed += duration
    assert elapsed == 30.0
    manifest = WORK / "concat.txt"
    manifest.write_text("".join(f"file '{p}'\n" for p in files))
    dest = ROOT / "docs" / f"{STEM}.mp4"
    run("ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", manifest, "-t", "30", "-vf", "setpts=PTS-STARTPTS,fade=t=in:st=0:d=0.2,fade=t=out:st=29.65:d=0.35", "-c:v", "libx264", "-preset", "fast", "-threads", "6", "-crf", "20", "-pix_fmt", "yuv420p", "-af", "asetpts=PTS-STARTPTS,loudnorm=I=-16:TP=-1.5:LRA=7,apad,atrim=0:30", "-c:a", "aac", "-ar", "48000", "-b:a", "160k", "-movflags", "+faststart", dest)
    vtt = ROOT / "docs" / f"{STEM}.vtt"
    vtt.write_text("\n".join(captions))
    for file in (dest, vtt):
        shutil.copyfile(file, ROOT / "marketing/images" / file.name)
    print(json.dumps({"video": str(dest), "bytes": dest.stat().st_size, "duration": elapsed, "narration": TRANSCRIPT}), flush=True)


if __name__ == "__main__":
    WORK.mkdir(parents=True, exist_ok=True)
    if not (WORK / "narration.txt").exists() or (WORK / "narration.txt").read_text().strip() != TRANSCRIPT or not all((WORK / f"voice-{s[0]}.wav").exists() for s in SCENES):
        voice()
    build()
