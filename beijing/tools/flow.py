"""走一遍真实流程（Mac 上）：地图 → 点故宫 → 播放 → 跳过 → 下一处 → 回地图；手机尺寸看地图。
用法：python flow.py <站点根地址> <输出目录>"""
import sys, pathlib
from playwright.sync_api import sync_playwright
url, out = sys.argv[1], pathlib.Path(sys.argv[2]); out.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type in ("error", "warning") and errs.append(m.text))
    pg.goto(url); pg.wait_for_timeout(1500); pg.screenshot(path=str(out / "flow-map.png"), full_page=True)
    pg.click(".cards a[data-site=gugong]")
    for k in range(6):
        pg.wait_for_timeout(2500)
        print("故宫", (k + 1) * 2.5, "秒：", pg.evaluate("document.body.className"), "|", pg.evaluate("document.querySelector('#sub span').textContent.slice(0,16)"), "| 卡片：", pg.evaluate("document.querySelector('#card b').textContent"))
    pg.screenshot(path=str(out / "flow-play.png"))
    pg.click("#skipfree"); pg.wait_for_timeout(1500); print("跳过后：", pg.evaluate("document.body.className")); pg.screenshot(path=str(out / "flow-free.png"))
    pg.mouse.move(640, 360); pg.mouse.down(); pg.mouse.move(400, 300, steps=8); pg.mouse.up(); pg.wait_for_timeout(500); pg.screenshot(path=str(out / "flow-drag.png"))
    pg.click("#next"); pg.wait_for_timeout(9000); print("下一处：", pg.evaluate("document.body.className"), pg.evaluate("document.title"), "|", pg.evaluate("document.querySelector('#sub span').textContent.slice(0,16)"))
    pg.screenshot(path=str(out / "flow-next.png"))
    pg.click("#back"); pg.wait_for_timeout(800); print("回地图：", pg.evaluate("document.body.className"))
    m = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    m.goto(url); m.wait_for_timeout(1500); m.screenshot(path=str(out / "flow-mobile.png"), full_page=True)
    print("\n".join(errs) or "无报错")
    b.close()
