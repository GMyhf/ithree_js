"""生成各位向导的配音：python3 beijing/tools/tts.py → beijing/audio/<古迹>-<序号>.mp3 与 durations.json"""
import asyncio, json, subprocess, pathlib
import edge_tts

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "audio"
# 各角色的音色加工：铜牛压低一点，回音加回声，其余只统一响度
AF = {"铜牛": "asetrate=24000*0.92,aresample=24000,loudnorm=I=-16",
      "回音": "aecho=0.8:0.5:180|360:0.32|0.15,loudnorm=I=-16"}

async def one(site, i, spec, text):
    sid = f"{site}-{i}"; raw = OUT / f"{sid}.raw.mp3"; dst = OUT / f"{sid}.mp3"
    spoken = text
    for a, b in spec.get("say", {}).items(): spoken = spoken.replace(a, b)  # 生僻字换成同音字再念
    await edge_tts.Communicate(spoken, spec["voice"], rate=spec["rate"], pitch=spec["pitch"]).save(str(raw))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af", AF.get(spec["who"], "loudnorm=I=-16"),
                    "-ar", "24000", "-ac", "1", "-b:a", "64k", str(dst)], check=True)
    raw.unlink()
    d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dst)]))
    return sid, round(d, 2)

async def main():
    import sys
    OUT.mkdir(exist_ok=True)
    data = json.loads((ROOT / "tools/lines.json").read_text())
    only = sys.argv[1:] or list(data)  # 可只重做指定古迹：python3 tts.py tiananmen
    jobs = [one(s, i, spec, t) for s, spec in data.items() if s in only for i, t in enumerate(spec["lines"])]
    old = json.loads((OUT / "durations.json").read_text()) if (OUT / "durations.json").exists() else {}
    res = {**old, **dict(await asyncio.gather(*jobs))}
    (OUT / "durations.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
    for s in data: print(s, round(sum(v for k, v in res.items() if k.startswith(s + "-")), 1), "秒")

asyncio.run(main())
