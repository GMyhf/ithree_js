"""批量截图检查（Mac 上用 GPU）：python snap.py <站点根地址> <输出目录> <古迹> 时刻1 时刻2 ...
时刻写 map 截地图页，free 截自由模式。"""
import sys, pathlib
from playwright.sync_api import sync_playwright
url, out, site, ts = sys.argv[1], pathlib.Path(sys.argv[2]), sys.argv[3], sys.argv[4:]
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
    for t in ts:
        q = "" if t == "map" else f"?site={site}&free=1" if t == "free" else f"?site={site}&t={t}&hold=1"
        pg.goto(url + q); pg.wait_for_timeout(3500)
        pg.screenshot(path=str(out / f"{site}-{t}.png"))
    print("\n".join(errs) or "无报错")
    b.close()
