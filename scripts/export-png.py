#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""用本机 Chrome / Edge 无头模式把 高清简历/*.html 渲染为 2382x3369 高清 PNG。

用法（在仓库根目录执行）：
    python scripts/export-png.py
"""

import glob
import os
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
]


def find_browser():
    for p in CANDIDATES:
        if os.path.isfile(p):
            return p
    return None


def main():
    browser = find_browser()
    if not browser:
        print("未找到 Chrome 或 Edge，请先安装后重试。")
        return 1
    htmls = sorted(glob.glob(str(ROOT / "高清简历" / "*.html")))
    if not htmls:
        print("未找到 高清简历/*.html")
        return 1
    for h in htmls:
        png = os.path.splitext(h)[0] + ".png"
        cmd = [
            browser,
            "--headless", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--force-device-scale-factor=3", "--window-size=794,1123",
            "--screenshot=" + png,
            pathlib.Path(h).as_uri(),
        ]
        print("rendering:", os.path.basename(png))
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
    print("完成：共 %d 张 PNG（2382x3369）。" % len(htmls))
    return 0


if __name__ == "__main__":
    sys.exit(main())
