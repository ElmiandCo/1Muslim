#!/usr/bin/env python3
"""Render Muslim Shop promo videos from licensed local photos."""
import os, subprocess, textwrap

SRC = "/workspace/services/revenue-agents/site/images"

def photo_path(photo):
    webp = os.path.join(SRC, photo + "-1600.webp")
    jpg = os.path.join("/tmp/v3-src", photo + ".jpg")
    return jpg if os.path.exists(jpg) else webp
WORK = "/tmp/promo-work"
SOCIAL = "/workspace/services/revenue-agents/media/social"
WEB = "/workspace/services/revenue-agents/site/media"
FONT = "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"
FONTB = "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf"
NAVY = "0x0b1220"
GOLD = "0xc4a46a"
IVORY = "0xf6f1e7"

CLIPS = [
    {
        "id": "ramadan-gifts",
        "seconds": 22,
        "beats": [
            ("gift", "Ramadan 2027 gift ideas"),
            ("prayer-rugs", "1. A prayer mat"),
            ("quran-cover", "2. A Qur’an edition"),
            ("tasbih-close", "3. Prayer beads"),
            ("gift", "Save this · muzapp.app"),
        ],
    },
    {
        "id": "new-muslim",
        "seconds": 23,
        "beats": [
            ("quran-open", "Gifts for a new Muslim?"),
            ("quran-cover", "A Qur’an with translation"),
            ("prayer-rugs", "A simple prayer mat"),
            ("tasbih-close", "Keep it simple and useful"),
            ("gift", "Gifts for new Muslims · muzapp.app"),
        ],
    },
    {
        "id": "prayer-mat",
        "seconds": 20,
        "beats": [
            ("prayer-rugs", "Buying a prayer mat?"),
            ("folded-carpets", "1. Size"),
            ("prayer-rugs", "2. Cushioning"),
            ("rolled-rug", "3. Backing"),
            ("prayer-rugs", "muzapp.app"),
        ],
    },
    {
        "id": "eid-abaya",
        "seconds": 24,
        "beats": [
            ("abaya-gold", "Eid abaya checklist"),
            ("abaya-gold", "1. Garment measurements"),
            ("abaya-texture", "2. Opacity and lining"),
            ("abaya-texture", "3. Sleeves and care"),
            ("abaya-gold", "muzapp.app"),
        ],
    },
    {
        "id": "wedding-gifts",
        "seconds": 23,
        "beats": [
            ("gift", "Nikkah or walima gift?"),
            ("prayer-rugs", "A prayer gift set"),
            ("ramadan-lantern", "A lantern for their home"),
            ("jewelry-chain", "A simple piece of jewelry"),
            ("tasbih", "Muslim Shop · muzapp.app"),
        ],
    },
]

def run(cmd):
    subprocess.check_call(cmd)

def beat_clip(photo, caption, seconds, out, width, height, zoom_in=True):
    frames = int(round(seconds * 30))
    # Slow Ken Burns: gentle zoom and a small pan.
    if zoom_in:
        z = "min(1.12,1+0.0011*on)"
        x = "iw/2-(iw/zoom/2)+8*on/max(1\\,{})".format(frames)
    else:
        z = "max(1.0,1.12-0.0011*on)"
        x = "iw/2-(iw/zoom/2)-8*on/max(1\\,{})".format(frames)
    y = "ih/2-(ih/zoom/2)"
    cap = os.path.join(WORK, "cap.txt")
    with open(cap, "w", encoding="utf-8") as fh:
        fh.write(caption)
    # Scale up first so the pan stays sharp, then zoompan to the frame.
    vf = (
        f"scale={width*2}:{height*2}:force_original_aspect_ratio=increase,"
        f"crop={width*2}:{height*2},"
        f"zoompan=z='{z}':x='{x}':y='{y}':d={frames}:s={width}x{height}:fps=30,"
        f"drawbox=x=0:y=ih*0.74:w=iw:h=ih*0.26:color={NAVY}@0.78:t=fill,"
        f"drawtext=fontfile={FONTB}:textfile={cap}:fontcolor={GOLD}:fontsize={int(width*0.058)}:"
        f"x=(w-text_w)/2:y=h*0.82:line_spacing=8,"
        f"drawtext=fontfile={FONT}:text='#ad':fontcolor={IVORY}:fontsize={int(width*0.032)}:"
        f"x=w-text_w-36:y=42:box=1:boxcolor={NAVY}@0.55:boxborderw=10"
    )
    run([
        "ffmpeg","-hide_banner","-loglevel","error","-y",
        "-loop","1","-i",photo_path(photo),
        "-vf",vf,"-frames:v",str(frames),
        "-c:v","libx264","-pix_fmt","yuv420p","-preset","veryfast","-crf","20",
        "-an",out,
    ])

def end_card(seconds, out, width, height):
    frames = int(round(seconds * 30))
    vf = (
        f"drawtext=fontfile={FONTB}:text='muzapp.app · Muslim Shop':fontcolor={GOLD}:"
        f"fontsize={int(width*0.055)}:x=(w-text_w)/2:y=(h-text_h)/2,"
        f"drawtext=fontfile={FONT}:text='#ad':fontcolor={IVORY}:fontsize={int(width*0.032)}:"
        f"x=w-text_w-36:y=42"
    )
    run([
        "ffmpeg","-hide_banner","-loglevel","error","-y",
        "-f","lavfi","-i",f"color=c={NAVY}:s={width}x{height}:d={seconds}:r=30",
        "-vf",vf,"-frames:v",str(frames),
        "-c:v","libx264","-pix_fmt","yuv420p","-preset","veryfast","-crf","20",
        "-an",out,
    ])

def concat_xfade(parts, out, fade=0.45):
    # Chain xfade. Each input duration is probed.
    durations = []
    for part in parts:
        probe = subprocess.check_output([
            "ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",part
        ], text=True).strip()
        durations.append(float(probe))
    inputs = []
    for part in parts:
        inputs += ["-i", part]
    filters = []
    last = "[0:v]"
    offset = 0.0
    for i in range(1, len(parts)):
        offset += durations[i-1] - fade
        label = f"[v{i}]"
        filters.append(f"{last}[{i}:v]xfade=transition=fade:duration={fade}:offset={offset:.3f}{label}")
        last = label
    run([
        "ffmpeg","-hide_banner","-loglevel","error","-y",
        *inputs,"-filter_complex",";".join(filters),
        "-map",last,"-c:v","libx264","-pix_fmt","yuv420p","-preset","medium","-crf","23",
        "-movflags","+faststart","-an",out,
    ])

def encode_social(src, dest):
    run([
        "ffmpeg","-hide_banner","-loglevel","error","-y","-i",src,
        "-c:v","libx264","-pix_fmt","yuv420p","-preset","medium","-crf","26",
        "-maxrate","4M","-bufsize","8M","-movflags","+faststart","-an",
        "-r","30", dest,
    ])

def encode_web(src, dest_mp4, dest_webm, width, height, crop):
    vf = crop
    run([
        "ffmpeg","-hide_banner","-loglevel","error","-y","-i",src,
        "-vf",vf,"-c:v","libx264","-pix_fmt","yuv420p","-preset","medium","-crf","30",
        "-maxrate","700k","-bufsize","1400k","-movflags","+faststart","-an","-r","30",
        dest_mp4,
    ])
    run([
        "ffmpeg","-hide_banner","-loglevel","error","-y","-i",src,
        "-vf",vf,"-c:v","libvpx-vp9","-b:v","0","-crf","38","-row-mt","1",
        "-deadline","good","-cpu-used","4","-an","-r","30",
        dest_webm,
    ])

def poster(src, dest):
    run([
        "ffmpeg","-hide_banner","-loglevel","error","-y","-ss","0.4","-i",src,
        "-frames:v","1","-vf","scale=720:-2","-c:v","libwebp","-quality","78", dest,
    ])

def render_master(clip, width, height, dest):
    beats = clip["beats"]
    end_s = 2.4
    fade = 0.4
    # Leave room for the end card and crossfades so the finished length matches the script.
    body = clip["seconds"] - end_s + fade
    each = (body + fade * (len(beats) - 1)) / len(beats)
    parts = []
    for i, (photo, caption) in enumerate(beats):
        path = os.path.join(WORK, f"{clip['id']}-{width}-{i}.mp4")
        beat_clip(photo, caption, each, path, width, height, zoom_in=(i % 2 == 0))
        parts.append(path)
    card = os.path.join(WORK, f"{clip['id']}-{width}-end.mp4")
    end_card(end_s, card, width, height)
    parts.append(card)
    concat_xfade(parts, dest, fade=fade)

def main():
    os.makedirs(WORK, exist_ok=True)
    os.makedirs(SOCIAL, exist_ok=True)
    os.makedirs(WEB, exist_ok=True)
    for clip in CLIPS:
        master = os.path.join(WORK, clip["id"]+"-master.mp4")
        print("render", clip["id"], flush=True)
        render_master(clip, 1080, 1920, master)
        social = os.path.join(SOCIAL, clip["id"]+"-1080x1920.mp4")
        encode_social(master, social)
        # Mobile 9:16
        encode_web(
            master,
            os.path.join(WEB, clip["id"]+"-720x1280.mp4"),
            os.path.join(WEB, clip["id"]+"-720x1280.webm"),
            720, 1280,
            "scale=720:1280",
        )
        # Desktop 4:5 crop from the vertical master
        encode_web(
            master,
            os.path.join(WEB, clip["id"]+"-720x900.mp4"),
            os.path.join(WEB, clip["id"]+"-720x900.webm"),
            720, 900,
            "crop=1080:1350:0:(ih-1350)/2,scale=720:900",
        )
        poster(master, os.path.join(WEB, clip["id"]+"-poster.webp"))
        print("done", clip["id"], os.path.getsize(social), flush=True)

if __name__ == "__main__":
    main()
