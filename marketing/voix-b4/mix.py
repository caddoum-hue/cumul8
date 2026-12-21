#!/usr/bin/env python3
"""Mixe les voix off (mp3/) sur les vidéos (videos-sans-voix/) -> sortie/. Usage : FFMPEG=/chemin/ffmpeg python3 mix.py"""
import subprocess, os, re, sys
H = os.path.dirname(os.path.abspath(__file__))
FF = os.environ.get("FFMPEG", "ffmpeg")
MP3 = os.environ.get("MP3DIR", os.path.join(H, "mp3"))
OUT = os.environ.get("OUTDIR", os.path.join(H, "sortie"))
os.makedirs(OUT, exist_ok=True)
names = {"m1": "M1-le-creux-de-15h", "m2": "M2-vie-secrete-carte-carton", "m3": "M3-il-a-juste-oublie",
         "m4": "M4-comme-les-grandes-enseignes", "m5": "M5-30-secondes-chrono"}
rows = [l.rstrip("\n").split("\t") for l in open(os.path.join(H, "voix-b4.tsv"), encoding="utf-8") if l.strip()]
def dur(p):
    e = subprocess.run([FF, "-i", p], capture_output=True, text=True).stderr
    h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", e).groups()
    return int(h) * 3600 + int(m) * 60 + float(s)
for vid, name in names.items():
    lines = [r for r in rows if r[0].startswith(vid + "-")]
    args = [FF, "-loglevel", "error", "-y", "-i", os.path.join(H, "videos-sans-voix", name + ".mp4")]
    fl, labs = [], []
    for i, (lid, s, e, t) in enumerate(lines):
        p = os.path.join(MP3, lid + ".mp3"); args += ["-i", p]
        d = dur(p) - 0.15; win = float(e) - float(s)
        tempo = max(1.0, min(1.25, d / win)) if d > win else 1.0
        print(f"{lid} voix {d:.2f}s fenetre {win:.2f}s tempo {tempo:.2f}" + ("  !! DEPASSE" if d / tempo > win + 0.3 else ""))
        fl.append(f"[{i+1}:a]aresample=48000,atempo={tempo:.3f},adelay={int(float(s)*1000)}:all=1,apad[v{i}]")
        labs.append(f"[v{i}]")
    fl.append(f"{''.join(labs)}amix=inputs={len(labs)}:normalize=0,volume=1.6,asplit=2[vo][sc]")
    fl.append("[0:a]volume=0.55[bg];[bg][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=350[duck]")
    fl.append("[duck][vo]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    args += ["-filter_complex", ";".join(fl), "-map", "0:v", "-map", "[a]", "-c:v", "copy",
             "-c:a", "aac", "-b:a", "192k", "-ar", "48000", os.path.join(OUT, name + ".mp4")]
    subprocess.check_call(args); print("ok", name)
