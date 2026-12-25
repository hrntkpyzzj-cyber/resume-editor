#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""还原仓库中以 base64 文本保存的二进制图片资源。

用法（在仓库根目录执行）：
    python scripts/restore-assets.py

assets-b64/ 下的文件名用 "__" 表示路径层级，去掉 ".b64" 后即目标相对路径，
例如：简历编辑小程序__assets__portrait.jpg.b64 -> 简历编辑小程序/assets/portrait.jpg
"""

import base64
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets-b64")


def main():
    if not os.path.isdir(SRC):
        print("未找到 assets-b64/ 目录，无需还原。")
        return 0
    count = 0
    for name in sorted(os.listdir(SRC)):
        if not name.endswith(".b64"):
            continue
        rel = name[:-4].replace("__", os.sep)
        dst = os.path.join(ROOT, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(os.path.join(SRC, name), "r", encoding="utf-8") as f:
            raw = "".join(line.strip() for line in f if not line.startswith("#"))
        with open(dst, "wb") as f:
            f.write(base64.b64decode(raw))
        print("restored:", rel)
        count += 1
    print("完成，共还原 %d 个文件。" % count)
    return 0


if __name__ == "__main__":
    sys.exit(main())
