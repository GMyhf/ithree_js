"""逐帧录制短片为 MP4（在有 GPU 的 Mac 上跑）。

用法：python record.py <页面地址> <输出.mp4> [宽 高 帧率]
页面要带 ?record=1：它暴露 __frame(t) 推进并渲染一帧、__audio() 离线渲染音轨。
需要：playwright（用本机 Chrome，channel="chrome"）、ffmpeg。
"""
import base64, subprocess, sys, time, pathlib

url, out = sys.argv[1], pathlib.Path(sys.argv[2])
W, H, FPS = (int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (1920, 1080, 30)
END = 94.0
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg.on("console", lambda m: m.type in ("error", "warning") and print("[页面]", m.text))
    pg.goto(url)
    pg.wait_for_function("window.__ready && window.__ready()", timeout=60000)
    print("显卡：", pg.evaluate("(()=>{const g=document.createElement('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'})()"))

    wav = out.with_suffix(".wav")
    t = time.time(); wav.write_bytes(base64.b64decode(pg.evaluate("window.__audio()")))
    print(f"音轨 {wav.stat().st_size/1e6:.1f} MB，用时 {time.time()-t:.0f}s")

    silent = out.with_suffix(".video.mp4")
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(FPS), "-i", "-",
                           "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", str(silent)], stdin=subprocess.PIPE)
    n = int(END * FPS); t = time.time()
    for i in range(n):
        pg.evaluate(f"window.__frame({i / FPS})")
        ff.stdin.write(pg.screenshot(type="jpeg", quality=93))
        if i % (FPS * 5) == 0: print(f"帧 {i}/{n}  {time.time()-t:.0f}s", flush=True)
    ff.stdin.close(); ff.wait(); b.close()

subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(silent), "-i", str(wav), "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
                "-shortest", "-movflags", "+faststart", str(out)], check=True)
silent.unlink(); wav.unlink()
print("完成", out, f"{out.stat().st_size/1e6:.1f} MB")
