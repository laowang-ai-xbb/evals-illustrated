# -*- coding: utf-8 -*-
"""AI Evals 独立视觉：图标 x2 / 封面 x2 / 资产 zip。

设计概念：AI 质量实验室。深海军蓝 + 电光青 + 荧光绿；
主符号为「扫描 Trace 的放大镜」，不使用 Anthropic 暖陶土色、A 字标、阶梯或上升曲线。
封面事实来源：hamel.dev 官方简介与 AI Evals 课程介绍（2026-12 查询）。
"""
import os
import zipfile
from PIL import Image, ImageDraw, ImageFont

D = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(D)

NAVY = (10, 18, 38)
NAVY_2 = (18, 31, 56)
NAVY_3 = (31, 48, 78)
BLUE = (37, 99, 235)
BLUE_D = (21, 94, 239)
CYAN = (34, 211, 238)
CYAN_D = (8, 145, 178)
LIME = (190, 242, 100)
ICE = (239, 244, 251)
WHITE = (255, 255, 255)
INK = (16, 24, 40)
SUB = (71, 84, 103)
MUTED = (102, 112, 133)
PALE = (181, 192, 212)
LINE = (214, 224, 238)
RED = (240, 68, 56)
GREEN = (18, 183, 106)

TITLE_FONT = "C:/Windows/Fonts/Noto Sans SC Medium (TrueType).otf"
SANS_CN = "C:/Windows/Fonts/Noto Sans SC (TrueType).otf"
SANS_MD = "C:/Windows/Fonts/Noto Sans SC Medium (TrueType).otf"
MONO = "C:/Windows/Fonts/consola.ttf"
GH_REPO = "github.com/laowang-ai-xbb/evals-illustrated"


def font(path, size):
    try:
        return ImageFont.truetype(path, int(size))
    except Exception:
        return ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", int(size))


def text_width(d, text, f):
    box = d.textbbox((0, 0), text, font=f)
    return box[2] - box[0]


def pill(d, x, y, text, fg, bg, outline=None, size=30, pad_x=24, h=58, mono=False):
    f = font(MONO if mono else SANS_MD, size)
    w = text_width(d, text, f) + pad_x * 2
    d.rounded_rectangle((x, y, x + w, y + h), radius=h // 2, fill=bg,
                        outline=outline, width=2 if outline else 1)
    d.text((x + w / 2, y + h / 2 - 1), text, font=f, fill=fg, anchor="mm")
    return w


def rich_line(d, x, y, runs, f):
    """在同一基线上绘制多色文字。runs=[(文字, 颜色)]。"""
    cursor = x
    for value, color in runs:
        d.text((cursor, y), value, font=f, fill=color)
        cursor += text_width(d, value, f)


def dark_grid(d, W, H):
    for x in range(0, W, 96):
        d.line((x, 0, x, H), fill=(15, 27, 49), width=1)
    for y in range(0, H, 96):
        d.line((0, y, W, y), fill=(15, 27, 49), width=1)
    for x in range(48, W, 192):
        for y in range(48, H, 192):
            d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(38, 57, 88))


def light_grid(d, W, H):
    for x in range(34, W, 96):
        d.line((x, 0, x, H), fill=(229, 236, 246), width=1)
    for y in range(0, H, 96):
        d.line((34, y, W, y), fill=(229, 236, 246), width=1)


def scan_mark(d, cx, cy, h, card, card_line, rows, lens, handle, fail=RED):
    """Trace 文档 + 放大镜：评估不是抽象跑分，而是逐条检查真实输出。"""
    w = h * 0.74
    x0, y0 = cx - w / 2, cy - h / 2
    x1, y1 = cx + w / 2, cy + h / 2
    t = max(3, int(h * 0.025))
    d.rounded_rectangle((x0, y0, x1, y1), radius=h * 0.08, fill=card,
                        outline=card_line, width=t)
    # 窗口控制点
    for i in range(3):
        px = x0 + h * 0.075 + i * h * 0.055
        d.ellipse((px - t, y0 + h * 0.075 - t, px + t, y0 + h * 0.075 + t),
                  fill=card_line)
    # 三条 trace，第二条是被放大的失败
    for i, ratio in enumerate((0.58, 0.72, 0.46)):
        yy = y0 + h * (0.27 + i * 0.19)
        d.rounded_rectangle((x0 + h * 0.09, yy, x0 + h * 0.09 + h * 0.045, yy + h * 0.045),
                            radius=h * 0.012, fill=fail if i == 1 else rows)
        d.rounded_rectangle((x0 + h * 0.18, yy, x0 + h * (0.18 + ratio * 0.62), yy + h * 0.035),
                            radius=h * 0.016, fill=rows)
    # 放大镜聚焦第二条 trace
    lc_x, lc_y, r = cx + w * 0.17, cy + h * 0.02, h * 0.265
    d.ellipse((lc_x - r, lc_y - r, lc_x + r, lc_y + r), outline=lens, width=max(5, int(h * 0.055)))
    d.line((lc_x + r * 0.70, lc_y + r * 0.70,
            lc_x + r * 1.52, lc_y + r * 1.52), fill=handle, width=max(6, int(h * 0.075)))


def gh_mark(im, cx, cy, size, fill):
    """使用已渲染的官方 octicon 缓存重新着色，避免资产生成依赖 skia。"""
    source = Image.open(os.path.join(D, "gh-mark-official.png")).convert("RGBA")
    mark = Image.new("RGBA", source.size, tuple(fill) + (0,))
    mark.putalpha(source.getchannel("A"))
    mark = mark.resize((size, size), Image.LANCZOS)
    im.paste(mark, (int(cx - size / 2), int(cy - size / 2)), mark)


def paste_avatar(im, x, y, size):
    av = Image.open(os.path.join(ROOT, "avatar.png")).convert("RGB").resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
    im.paste(av, (x, y), mask)


def footer(im, dark=True):
    """与画面同色的整合式页脚，不再套用旧教程的白色横条。"""
    W, H = im.size
    d = ImageDraw.Draw(im)
    fg = WHITE if dark else INK
    sub = PALE if dark else MUTED
    line = NAVY_3 if dark else LINE
    y = H - 176
    d.line((96, y, W - 96, y), fill=line, width=2)
    d.ellipse((92, H - 140, 180, H - 52), fill=CYAN if dark else BLUE)
    paste_avatar(im, 96, H - 136, 80)
    d.text((204, H - 136), "老王AI瞎bb", font=font(SANS_MD, 38), fill=fg)
    d.text((204, H - 84), "小红书 · 零基础图解", font=font(SANS_CN, 27), fill=sub)
    gh_mark(im, W - 112, H - 108, 42, fg)
    label = "GitHub 开源"
    lf = font(SANS_MD, 29)
    lw = text_width(d, label, lf)
    d.text((W - 142 - lw, H - 125), label, font=lf, fill=sub)
    rf = font(MONO, 20)
    rw = text_width(d, GH_REPO, rf)
    d.text((W - 96 - rw, H - 73), GH_REPO, font=rf, fill=sub)


def icon_a():
    S = 1024
    im = Image.new("RGB", (S, S), ICE)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((72, 72, 952, 952), radius=210, fill=NAVY)
    # 两个角标让图标像一台质检仪器，而非旧版印章
    d.line((154, 290, 154, 154, 290, 154), fill=CYAN, width=14)
    d.line((734, 870, 870, 870, 870, 734), fill=LIME, width=14)
    scan_mark(d, 495, 490, 520, NAVY_2, NAVY_3, WHITE, CYAN, LIME)
    out = os.path.join(D, "图标-Evals-扫描镜-深色.png")
    im.save(out, "PNG", optimize=True)
    print("saved", out)
    return out


def icon_b():
    S = 1024
    im = Image.new("RGB", (S, S), ICE)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((72, 72, 952, 952), radius=210, fill=BLUE)
    d.rounded_rectangle((116, 116, 908, 908), radius=174, outline=(115, 157, 247), width=3)
    scan_mark(d, 495, 490, 520, WHITE, (191, 219, 254), NAVY, LIME, NAVY)
    out = os.path.join(D, "图标-Evals-扫描镜-蓝色.png")
    im.save(out, "PNG", optimize=True)
    print("saved", out)
    return out


def trace_panel(d):
    """封面 A 主视觉：一张真实 Trace 质检工作台。"""
    x, y, w, h = 96, 1010, 1344, 500
    d.rounded_rectangle((x, y, x + w, y + h), radius=30, fill=NAVY_2, outline=NAVY_3, width=3)
    d.text((x + 38, y + 34), "PRODUCTION TRACE / 真实输出质检", font=font(MONO, 25), fill=CYAN)
    d.text((x + w - 38, y + 34), "LIVE", font=font(MONO, 25), fill=LIME, anchor="ra")
    d.line((x + 34, y + 84, x + w - 34, y + 84), fill=NAVY_3, width=2)
    rows = [
        ("回答有没有解决用户问题", "PASS", LIME),
        ("有没有编造不存在的事实", "FAIL", RED),
        ("检索有没有找对资料", "PASS", LIME),
        ("工具调用有没有成功", "CHECK", CYAN),
    ]
    for i, (label, status, color) in enumerate(rows):
        yy = y + 116 + i * 88
        if i == 1:
            d.rounded_rectangle((x + 26, yy - 12, x + w - 26, yy + 60), radius=14,
                                fill=(43, 31, 50), outline=(121, 53, 63), width=2)
        d.text((x + 46, yy + 5), "%02d" % (i + 1), font=font(MONO, 25), fill=PALE)
        d.text((x + 116, yy + 2), label, font=font(SANS_CN, 31), fill=WHITE)
        sw = text_width(d, status, font(MONO, 25)) + 30
        d.rounded_rectangle((x + w - 52 - sw, yy, x + w - 52, yy + 48), radius=12,
                            fill=NAVY_3, outline=color, width=2)
        d.text((x + w - 52 - sw / 2, yy + 24), status, font=font(MONO, 25), fill=color, anchor="mm")
    # 放大镜压在失败行上，和图标形成统一识别符号
    d.ellipse((1100, 1168, 1270, 1338), outline=CYAN, width=13)
    d.line((1225, 1295, 1315, 1385), fill=LIME, width=20)
    d.rounded_rectangle((1000, 1370, 1258, 1430), radius=18, fill=CYAN)
    d.text((1129, 1400), "先看失败", font=font(SANS_MD, 32), fill=NAVY, anchor="mm")


def cover_a():
    W, H = 1536, 2048
    im = Image.new("RGB", (W, H), NAVY)
    d = ImageDraw.Draw(im)
    dark_grid(d, W, H)
    d.text((96, 68), "FIELD NOTES / AI QUALITY", font=font(MONO, 27), fill=CYAN)
    d.text((W - 96, 68), "01 / EVALS", font=font(MONO, 27), fill=PALE, anchor="ra")

    pill(d, 96, 142, "前 GITHUB / AIRBNB · 20+ 年 ML 实战", CYAN, NAVY_2, NAVY_3, 29, 25, 60)
    rich_line(d, 96, 278, [("5000+", LIME), (" 学员的", WHITE)], font(TITLE_FONT, 100))
    d.text((88, 416), "AI Evals", font=font(TITLE_FONT, 158), fill=LIME)
    d.text((92, 618), "实战方法", font=font(TITLE_FONT, 116), fill=WHITE)
    d.text((96, 790), "Hamel Husain × Shreya Shankar", font=font(SANS_MD, 41), fill=WHITE)
    d.text((96, 858), "62 问 FAQ · 14 节中文图解 · 零基础", font=font(SANS_CN, 34), fill=PALE)
    # 大标题旁的取景框
    d.line((1310, 300, 1416, 300, 1416, 406), fill=CYAN, width=7)
    d.line((1416, 574, 1416, 680, 1310, 680), fill=CYAN, width=7)

    trace_panel(d)

    d.text((96, 1570), "课程学员来自 500+ 公司，包括", font=font(SANS_CN, 31), fill=PALE)
    xx = 96
    for name in ("OpenAI", "Anthropic", "Google"):
        xx += pill(d, xx, 1630, name, WHITE, NAVY_2, NAVY_3, 29, 28, 62, True) + 18
    d.text((96, 1742), "不靠感觉，用数据判断 AI 好不好", font=font(TITLE_FONT, 49), fill=WHITE)
    footer(im, dark=True)
    out = os.path.join(D, "封面-Evals-A-5000学员实战课.png")
    im.save(out, "PNG", optimize=True)
    print("saved", out)
    return out


def compare_panel(d):
    """封面 B 主视觉：凭感觉 vs 用 Evals 的对照实验板。"""
    y, h = 1050, 448
    # 左：模糊直觉
    d.rounded_rectangle((96, y, 704, y + h), radius=28, fill=WHITE, outline=LINE, width=3)
    d.text((136, y + 36), "凭感觉", font=font(TITLE_FONT, 42), fill=MUTED)
    d.text((664, y + 44), "GUESS", font=font(MONO, 23), fill=MUTED, anchor="ra")
    guesses = ["“看起来挺聪明”", "“跑分好像不错”", "“用户应该会喜欢”"]
    for i, value in enumerate(guesses):
        yy = y + 132 + i * 88
        d.ellipse((138, yy + 4, 168, yy + 34), outline=RED, width=3)
        d.line((146, yy + 12, 160, yy + 26), fill=RED, width=3)
        d.line((160, yy + 12, 146, yy + 26), fill=RED, width=3)
        d.text((192, yy), value, font=font(SANS_CN, 31), fill=SUB)
    # 右：证据闭环
    d.rounded_rectangle((736, y, 1440, y + h), radius=28, fill=NAVY, outline=NAVY, width=3)
    d.text((780, y + 36), "用 Evals", font=font(TITLE_FONT, 42), fill=WHITE)
    d.text((1396, y + 44), "EVIDENCE", font=font(MONO, 23), fill=CYAN, anchor="ra")
    facts = [("看真实 Trace", "逐条检查真实输出"), ("记失败清单", "问题归类才修得完"), ("验收 LLM Judge", "自动评分先对齐人")]
    for i, (title, sub) in enumerate(facts):
        yy = y + 124 + i * 94
        d.rounded_rectangle((780, yy, 816, yy + 36), radius=9, fill=LIME)
        d.line((789, yy + 18, 798, yy + 27, 809, yy + 9), fill=NAVY, width=4)
        d.text((840, yy - 5), title, font=font(SANS_MD, 31), fill=WHITE)
        d.text((840, yy + 40), sub, font=font(SANS_CN, 24), fill=PALE)


def cover_b():
    W, H = 1536, 2048
    im = Image.new("RGB", (W, H), ICE)
    d = ImageDraw.Draw(im)
    light_grid(d, W, H)
    d.rectangle((0, 0, 34, H), fill=NAVY)
    d.rectangle((34, 0, 44, H), fill=CYAN)
    d.text((96, 68), "AI QUALITY / FIELD GUIDE", font=font(MONO, 27), fill=BLUE_D)
    d.text((W - 96, 68), "02 / EVALS", font=font(MONO, 27), fill=MUTED, anchor="ra")

    pill(d, 96, 142, "AI 产品上线前，先补上这一课", BLUE_D, (223, 234, 252), (191, 219, 254), 30, 25, 60)
    d.text((92, 264), "AI 产品", font=font(TITLE_FONT, 108), fill=INK)
    d.text((88, 408), "别靠感觉", font=font(TITLE_FONT, 138), fill=BLUE)
    rich_line(d, 92, 596, [("要靠 ", INK), ("Evals", CYAN_D)], font(TITLE_FONT, 126))
    d.text((96, 782), "前 GitHub / Airbnb 专家 Hamel 的实战方法论", font=font(SANS_MD, 37), fill=SUB)

    # 三个事实徽章：资历与影响力前置，但不冒充厂商背书
    badges = [("20+ 年", "ML 实战"), ("5000+", "课程学员"), ("500+", "学员所在公司")]
    bx = 96
    for i, (big, small) in enumerate(badges):
        bw = 400 if i < 2 else 464
        d.rounded_rectangle((bx, 872, bx + bw, 1000), radius=22, fill=WHITE, outline=LINE, width=2)
        d.text((bx + 28, 892), big, font=font(TITLE_FONT, 47), fill=BLUE if i != 1 else CYAN_D)
        d.text((bx + 28, 954), small, font=font(SANS_CN, 25), fill=MUTED)
        bx += bw + 24

    compare_panel(d)

    d.text((96, 1560), "先看失败，再出考卷", font=font(TITLE_FONT, 57), fill=INK)
    d.text((96, 1648), "62 问 FAQ · 14 节图解课 · 82 道自测 · 无需编程", font=font(SANS_CN, 32), fill=SUB)
    d.text((96, 1730), "学员来自 OpenAI · Anthropic · Google 等 500+ 公司", font=font(SANS_CN, 28), fill=MUTED)
    footer(im, dark=False)
    out = os.path.join(D, "封面-Evals-B-别靠感觉.png")
    im.save(out, "PNG", optimize=True)
    print("saved", out)
    return out


def pack_assets(paths):
    out = os.path.join(ROOT, "AI-Evals-icon与封面.zip")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for p in paths:
            z.write(p, os.path.basename(p))
    print("zip:", out, os.path.getsize(out), "bytes")
    return out


if __name__ == "__main__":
    assets = [icon_a(), icon_b(), cover_a(), cover_b()]
    pack_assets(assets)
