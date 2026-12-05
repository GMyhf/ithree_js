"""用 edge-tts 生成配音：python3 tools/tts.py  →  audio/<id>.mp3 与 audio/durations.json"""
import asyncio, json, subprocess, pathlib
import edge_tts

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "audio"

async def one(l):
    raw = OUT / f"{l['id']}.raw.mp3"
    await edge_tts.Communicate(l["text"], l["voice"], rate=l["rate"], pitch=l["pitch"]).save(str(raw))
    dst = OUT / f"{l['id']}.mp3"
    # 龙王：再压低一点并加回声；其他角色只做响度统一
    af = "asetrate=24000*0.88,aresample=24000,aecho=0.8:0.6:60|120:0.35|0.2,loudnorm=I=-16" if l["who"] == "龙王" else "loudnorm=I=-16"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af", af, "-ar", "24000", "-ac", "1", "-b:a", "64k", str(dst)], check=True)
    raw.unlink()
    d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dst)]))
    return l["id"], round(d, 2)

async def main():
    OUT.mkdir(exist_ok=True)
    lines = json.loads((ROOT / "tools/lines.json").read_text())
    res = dict(await asyncio.gather(*(one(l) for l in lines)))
    (OUT / "durations.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
    print(res)

asyncio.run(main())
