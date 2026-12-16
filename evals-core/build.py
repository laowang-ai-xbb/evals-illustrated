# -*- coding: utf-8 -*-
"""把《AI Evals: Everything You Need to Know》组装成单文件中文图解 HTML。
   复用既有教程的交互骨架，内容、配色、图解与品牌符号均切换为 Evals 独立版本。"""
import io, os, re, json, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(os.path.dirname(ROOT), 'Anthropic大企业AI落地指南.html')
OUT = os.path.join(os.path.dirname(ROOT), 'AI-Evals-零基础图解教程.html')
sys.path.insert(0, ROOT)
from lessons import LESSONS
from content import ANSWERS
from extra_bank import CH1, CH2, CH3, ALL as EXTRA
from mobile_figs import make_mobile_figure

TITLE = '硅谷大牛教你做 AI Evals｜零基础图解教程'
SHORT = '硅谷大牛教你做 AI Evals'
DESC = ('Hamel Husain 与 Shreya Shankar《AI Evals: Everything You Need to Know》中文零基础图解版：'
        '错误分析四步法 + 二元评估 + LLM judge 验收 + CI 与生产双轨。62 问 FAQ 重组为 14 课。')
SRC_URL = 'https://hamel.dev/blog/posts/evals-faq/'

s = io.open(BASE, encoding='utf-8').read()
orig = len(s)

# ---------- 1. head 元信息 ----------
s = re.sub(r'<title>.*?</title>', '<title>' + TITLE + '</title>', s, count=1)
s = re.sub(r'<meta name="description" content="[^"]*"',
           '<meta name="description" content="' + DESC + '"', s, count=1)
s = re.sub(r'<meta name="keywords" content="[^"]*"',
           '<meta name="keywords" content="AI Agent,Building Effective Agents,Anthropic,工作流,提示词链,路由,并行,调度者,评估循环,ACI,工具设计,零基础图解教程"',
           s, count=1)
s = re.sub(r'<meta property="og:title" content="[^"]*"',
           '<meta property="og:title" content="' + SHORT + '"', s, count=1)
s = re.sub(r'<meta property="og:description" content="[^"]*"',
           '<meta property="og:description" content="14 节中文图解课，把 Hamel 与 Shreya 的 AI Evals FAQ 讲成零基础也能懂的评估指南。"', s, count=1)

# ---------- 2. JSON-LD ----------
ld_start = s.index('<script type="application/ld+json">')
ld_end = s.index('</script>', ld_start) + len('</script>')
chapters = []
for i, lv in enumerate(LESSONS):
    m = re.search(r'<h2>(.*?)<span class="lesson-tag"', lv)
    name = re.sub('<[^>]+>', '', m.group(1)).strip() if m else '第 %d 课' % i
    chapters.append({'@type': 'Chapter', 'name': '第 %d 课 %s' % (i, name), 'position': i + 1})
chapters.append({'@type': 'Chapter', 'name': '术语速查表', 'position': 15})
ld = {
    '@context': 'https://schema.org', '@type': 'LearningResource',
    'name': TITLE, 'description': DESC, 'inLanguage': 'zh-CN',
    'learningResourceType': 'tutorial', 'educationalLevel': 'beginner',
    'teaches': ['错误分析四步法', '失败清单', '二元评估', 'LLM judge 验收（TPR/TNR）',
                '数据量三阶段', '仁慈独裁者', '评估工具自建', 'CI 与生产监控', '护栏与评估器'],
    'license': 'https://creativecommons.org/licenses/by/4.0/', 'isAccessibleForFree': True,
    'author': [
        {'@type': 'Organization', 'name': 'Hamel Husain & Shreya Shankar（原文《AI Evals: Everything You Need to Know》）'},
        {'@type': 'Person', 'name': '老王AI瞎bb（中文图解版）', 'url': 'https://github.com/laowang-ai-xbb'}
    ],
    'citation': SRC_URL, 'hasPart': chapters
}
s = s[:ld_start] + '<script type="application/ld+json">\n' + json.dumps(ld, ensure_ascii=False, indent=2) + '\n</script>' + s[ld_end:]

# ---------- 3. 侧边栏目录 ----------
nav_groups = [
    ('起步 · 是什么怎么开始', [(0, 'Evals 是什么'), (1, '最低配起步'), (2, '错误分析四步法')]),
    ('出题 · 数据与标准', [(3, '要多少数据'), (4, '只判过/挂'), (5, 'LLM judge'), (6, '现成指标是坑'), (7, '谁来标数据')]),
    ('运行与专项', [(8, '评估工具'), (9, 'CI 与生产'), (10, '护栏与评估器'), (11, 'RAG/编码/Agent'), (12, 'LLM 帮忙人拍板'), (13, '收尾三句话')]),
]
nav = '<aside class="sidebar" aria-label="课程目录">\n'
nav += ('  <div class="brand">\n    <div class="brand-top">\n      <div class="logo"><span class="dot">✦</span><span class="logo-text">' + SHORT + '</span></div>\n'
        '      <button class="drawer-close" data-act="close" aria-label="关闭目录">×</button>\n    </div>\n'
        '    <p>AI Evals FAQ 中文图解版<br>重组为 14 课 + 1 张术语表</p>\n  </div>\n  <nav>\n')
for gt, items in nav_groups:
    nav += '    <div class="nav-group">\n      <div class="gt">' + gt + '</div>\n'
    for n, label in items:
        nav += '      <a href="#c%d"><span class="n">%d</span><span class="lbl">%s</span></a>\n' % (n, n, label)
    nav += ('    </div>\n')
nav += ('    <div class="nav-group">\n      <div class="gt">附录 · 查与练</div>\n'
        '      <a href="#gloss"><span class="n">★</span><span class="lbl">术语速查表</span></a>\n'
        '      <a href="#exams"><span class="n">✎</span><span class="lbl">章节测试</span></a>\n'
        '      <a href="#finalexam"><span class="n">🏁</span><span class="lbl">全书测试</span></a>\n'
        '    </div>\n  </nav>\n</aside>')
a = s.index('<aside class="sidebar"')
b = s.index('</aside>', a) + len('</aside>')
s = s[:a] + nav + s[b:]

# ---------- 4. hero 区 ----------
s = s.replace('<b>20</b><span>节课程</span>', '<b>14</b><span>节课程</span>')
s = s.replace('<b>20</b><span>张原创图解</span>', '<b>14</b><span>张原创图解</span>')
s = s.replace('<b>60</b><span>张术语卡</span>', '<b>45</b><span>张术语卡</span>')
s = re.sub(r'<p class="lead">.*?</p>',
           '<p class="lead">把硅谷大牛 Hamel 与 Shreya 的 AI Evals 实战方法拆成一条零基础学习路线：'
           '先看失败、再出考卷、judge 验收后上岗。课程已有 5000+ 学员，来自 500+ 公司；'
           '从「看 20 条数据」讲到「护栏怎么配」，不需要编程基础。</p>',
           s, count=1, flags=re.S)
s = s.replace('目标 · 从 0 到看懂大企业怎么落地 AI Agent',
              '目标 · 从 0 到看懂 AI 产品到底好不好用')
s = re.sub(r'(<h1[^>]*>).*?(</h1>)', r'\1硅谷大牛教你做 AI Evals\2', s, count=1, flags=re.S)

# ---------- 5. 课程正文 ----------
a = s.index('<section class="lesson" id="c0">')
b = s.index('<section class="lesson" id="exams">')
body = '\n<!-- ==================== 正文：AI Evals FAQ ==================== -->\n'
body += '\n\n'.join(LESSONS) + '\n\n'
s = s[:a] + body + s[b:]
# 课内自测的权威答案随 DOM 输出，运行时不再依赖共享骨架的固定数组。
if len(LESSONS) != len(ANSWERS):
    raise RuntimeError('LESSONS 与 ANSWERS 数量不一致')
for _qi, _answer in enumerate(ANSWERS):
    _old = '<div class="quiz" data-quiz="%d">' % _qi
    _new = '<div class="quiz" data-quiz="%d" data-correct="%d">' % (_qi, _answer)
    if s.count(_old) != 1:
        raise RuntimeError('课内自测序号异常: %d' % _qi)
    s = s.replace(_old, _new, 1)

# ---------- 6. 术语表 ----------
GLOSS = [
 ('Evals','Evaluations','判断 AI 系统干得好不好的考试'),
 ('模型跑分','Benchmark','厂商统一考卷的分数，只能帮你挑模型'),
 ('产品评估','Product evals','针对你的业务出的考卷，本教程主角'),
 ('Trace','Trace','一次完整会话的全记录：对话+工具调用+检索'),
 ('MVE','Minimum Viable Eval','最小可行评估：人工看 20-50 条输出'),
 ('仁慈独裁者','Benevolent dictator','一个懂用户的行家，质量标准的最终拍板人'),
 ('错误分析','Error analysis','翻数据、记失败、归清单——评估的地基'),
 ('开放编码','Open coding','不设框架自由记失败笔记'),
 ('失败清单','Failure taxonomy','失败笔记归堆后的分类清单'),
 ('理论饱和','Saturation','新数据不再带来新失败类型'),
 ('标准漂移','Criteria drift','看过真实输出后对「什么是好」的判断会变'),
 ('合成数据','Synthetic data','没流量时造的测试数据，先定维度再生成'),
 ('代码断言','Code-based eval','用确定性代码规则检查，最便宜'),
 ('LLM judge','LLM-as-a-Judge','让大模型判过/挂的自动评估器'),
 ('TPR','True Positive Rate','真失败被抓住的比例，漏检的反面'),
 ('TNR','True Negative Rate','真正确被放行的比例，误报的反面'),
 ('二元评估','Binary eval','只判 Pass/Fail，逼出清晰标准'),
 ('李克特量表','Likert scale','1-5 打分制，原文不推荐'),
 ('子检查','Sub-checks','把模糊维度拆成多个二元检查'),
 ('过挂率','Pass-all rate','全部检查都过的比例，最简聚合指标'),
 ('数据切分','Train/Dev/Test','养 judge 三份数据：学、调、终考'),
 ('消融实验','Ablation study','逐个去掉上下文看成绩变不变'),
 ('Cohen\'s Kappa',"Cohen's Kappa",'扣除碰巧一致后的标注一致性分数'),
 ('对齐会','Alignment session','把标注分歧变成明确规则的会'),
 ('通用指标','Generic metrics','helpfulness/幻觉分等现成分数，不能当成绩'),
 ('ROUGE','ROUGE','与参考答案的相似度分，LLM 时代基本没用'),
 ('标注工具','Annotation tool','给人看 trace 打标签的界面，自建优于现成'),
 ('批量导出','Bulk export','一次拉走全部数据的 API 能力'),
 ('渐进展开','Progressive disclosure','重要的先看，细节折叠'),
 ('CI 评估','CI evals','上线前跑的小考卷，防老毛病复发'),
 ('生产监控','Production monitoring','上线后抽样跑评估，抓新问题'),
 ('置信区间','Confidence interval','指标波动范围，下限破线就查'),
 ('评估饱和','Eval saturation','考题全过=考卷没信息量'),
 ('护栏','Guardrail','请求路径上的毫秒级安检，拦硬失败'),
 ('评估器','Evaluator','事后异步质检，不拦人'),
 ('误报','False positive','把好的拦下来，护栏误报=生产事故'),
 ('Recall@k','Recall@k','该找到的文档里前 k 条命中多少'),
 ('私有基准','Private benchmark','自己业务真实任务+测试搭的考场'),
 ('转换失败矩阵','Transition matrix','行=最后成功状态，列=第一失败状态'),
 ('N-1 测试','N-1 testing','拿真实对话前 N-1 轮测下一轮'),
 ('主动学习','Active learning','模型挑最值得人看的例子'),
 ('维度法','Dimensions','按维度组合造合成数据'),
 ('拒答能力','Abstention ability','知道自己不知道，该拒答就拒答'),
 ('错误发现','Error discovery','错误分析第一阶段：翻数据记失败'),
 ('过拟合','Overfitting','只在开发集上好，新数据就拉胯'),
]
rows = '\n'.join('        <tr><td>%s</td><td>%s</td><td>%s</td></tr>' % r for r in GLOSS)
gloss_new = ('<section class="lesson" id="gloss">\n  <div class="lesson-head">\n'
             '    <span class="lesson-num">附录</span>\n'
             '    <div><h2>术语速查表：一张表看懂所有黑话<span class="lesson-tag">收藏</span></h2>'
             '<p class="lesson-sub">忘了哪个词，回来查。</p></div>\n  </div>\n\n'
             '  <div class="tbl-wrap">\n    <table>\n      <thead><tr><th>中文</th><th>英文</th><th>大白话</th></tr></thead>\n'
             '      <tbody>\n' + rows + '\n      </tbody>\n    </table>\n  </div>\n'
             '</section>')
a = s.index('<section class="lesson" id="gloss">')
b = s.index('</section>', a) + len('</section>')
s = s[:a] + gloss_new + s[b:]

# ---------- 7. 题库 ----------
quiz_items = []
for i, lv in enumerate(LESSONS):
    m = re.search(r'<div class="quiz" data-quiz="\d+">(.*?)</div><!-- src:', lv, re.S)
    if not m:
        continue
    chunk = m.group(1)
    qm = re.search(r'<div class="quiz-q"><span class="quiz-n">[^<]*</span>(.*?)</div>', chunk, re.S)
    opts = re.findall(r'data-i="\d+">[A-D]\. ([^<]*)</button>', chunk)
    exp = re.search(r'<div class="quiz-exp"[^>]*>(.*?)</div>', chunk, re.S)
    srcm = re.search(r'<!-- src:([^ ]+) -->', lv)
    if not (qm and len(opts) == 4 and exp):
        print('WARN quiz parse fail at', i)
        continue
    qq = re.sub('<[^>]+>', '', qm.group(1)).strip()
    e = re.sub('<[^>]+>', '', exp.group(1)).strip()
    quiz_items.append({'q': qq, 'o': opts, 'a': ANSWERS[i % len(ANSWERS)],
                       'e': e, 's': (srcm.group(1) if srcm else '课程自测')})

# 分组：每 5 课一个 board（14 课 → 3 个板：0-4 / 5-9 / 10-13）
boards2 = {}
for i, item in enumerate(quiz_items):
    key = 'board%d' % (i // 5 + 1)
    boards2.setdefault(key, {'chapters': [], 'items': []})
    boards2[key]['chapters'].append(i)
    boards2[key]['items'].append(item)
boards = {}
for bname, items in [('board1', CH1), ('board2', CH2), ('board3', CH3)]:
    boards.setdefault(bname, {'chapters': [], 'items': []})
    boards[bname]['items'].extend(items)
extra_mix = CH1[:5] + CH2[:6] + CH3[:6]
boards.setdefault('board4', {'chapters': [], 'items': []})['items'].extend(extra_mix)

for k, v in boards2.items():
    v['chapters'] = sorted(set(v['chapters']))
    if k in boards:
        boards[k]['chapters'] = v['chapters'] + boards[k]['chapters']
        boards[k]['items'] = v['items'] + boards[k]['items']
    else:
        boards[k] = v

# 重排补充题选项，让整体答案分布均匀
_target = [1, 2, 0, 3, 2, 0, 3, 1, 0, 3, 1, 2, 3, 1, 2, 0]
for _bi, (_bk, _bv) in enumerate(sorted(boards.items())):
    for _ii, _q in enumerate(_bv['items']):
        if _ii < 5:
            continue
        _want = _target[(_bi * 5 + _ii) % len(_target)]
        if _q['a'] == _want:
            continue
        _corr = _q['o'][_q['a']]
        _rest = [o for j, o in enumerate(_q['o']) if j != _q['a']]
        _new, _ri = [], 0
        for _j in range(4):
            if _j == _want: _new.append(_corr)
            else: _new.append(_rest[_ri]); _ri += 1
        _q['o'] = _new
        _q['a'] = _want

bank = 'var QUIZ_BANK=' + json.dumps(boards, ensure_ascii=False, separators=(',', ':')) + ';'
s = re.sub(r'var QUIZ_BANK=\{.*?\};\n', lambda m: bank + '\n', s, count=1, flags=re.S)

# ---------- 8. 品牌口径 ----------
s = s.replace('Anthropic 教你造 AI Agent', SHORT)
s = s.replace('Anthropic FDE教你在大厂落地 AI 智能体', SHORT)
s = s.replace('Anthropic 工程师教你落地 AI Agent', SHORT)
s = s.replace('Building Effective Agents 中文图解版', 'AI Evals FAQ 中文图解版')
s = s.replace("ctx.fillText('Anthropic 工程师',W/2,235);", "ctx.fillText('AI Evals 图解课',W/2,235);")
s = s.replace("{min:19, name:'FDE 预备役', sub:'FDE Ready'}",
              "{min:13, name:'Evals 内行', sub:'Evals Insider'}")
s = s.replace("{min:13, name:'Agent 架构师预备役', sub:'Agent Architect Ready'}",
              "{min:13, name:'Evals 内行', sub:'Evals Insider'}")
s = s.replace('满分！你已经摸到 FDE 的门了', '满分！你已经摸到 Evals 内行的门了')
s = s.replace('满分！你已经摸到 Agent 架构师的门了', '满分！你已经摸到 Evals 内行的门了')
s = s.replace("title:\'看懂大厂落地 AI · \'+courseName(id)", "title:\'看懂 AI Evals · \'+courseName(id)")
s = s.replace("title:\'看懂怎么造 Agent · \'+courseName(id)", "title:\'看懂 AI Evals · \'+courseName(id)")
s = s.replace('· Anthropic FDE 落地课', '· AI Evals 图解课')
s = s.replace('· Anthropic 造 Agent 图解课', '· AI Evals 图解课')
s = s.replace("title:'我看懂了大厂怎么落地 AI'", "title:'我看懂了 AI Evals'")
s = s.replace("title:'我看懂了怎么造 AI Agent'", "title:'我看懂了 AI Evals'")
s = s.replace('段位：FDE 预备役', '段位：Evals 内行')
s = s.replace('段位：Agent 架构师预备役', '段位：Evals 内行')
s = s.replace('我看到你在读《Anthropic FDE教你在大厂落地 AI 智能体》', '我看到你在读《硅谷大牛教你做 AI Evals》')
s = s.replace('我看到你在读《Anthropic 教你造 AI Agent》', '我看到你在读《硅谷大牛教你做 AI Evals》')
s = s.replace("'Anthropic FDE 团队'", "'Hamel & Shreya'")
s = s.replace("'Anthropic'", "'Hamel & Shreya'")
s = s.replace('你距离Anthropic团队更近了', '你离 Evals 内行更近了')
s = s.replace('你离 Agent 架构师更近了', '你离 Evals 内行更近了')
s = s.replace('class="wm" aria-hidden="true">Anthropic FDE · 大厂落地 AI 智能体',
              'class="wm" aria-hidden="true">Hamel · AI Evals FAQ')
s = s.replace('class="wm" aria-hidden="true">Anthropic · Building Effective Agents',
              'class="wm" aria-hidden="true">Hamel · AI Evals FAQ')
s = s.replace('https://github.com/laowang-ai-xbb/anthropic-fde-agent-field-guide',
              'https://github.com/laowang-ai-xbb/evals-illustrated')
s = s.replace('https://github.com/laowang-ai-xbb/effective-agents-illustrated',
              'https://github.com/laowang-ai-xbb/evals-illustrated')
s = s.replace("内容原作：Anthropic FDE 团队《How Anthropic's engineers turn ideas into AI agents》",
              '内容原作：Hamel Husain & Shreya Shankar《AI Evals: Everything You Need to Know》')
s = s.replace('内容原作：Anthropic《Building Effective Agents》（Erik S. & Barry Zhang）',
              '内容原作：Hamel Husain & Shreya Shankar《AI Evals: Everything You Need to Know》')
s = s.replace("h1.innerHTML='Anthropic FDE教你<br><span class=\"grad\">大厂落地 AI 智能体</span>';",
              "h1.innerHTML='Hamel 教你做<br><span class=\"grad\">AI Evals</span>';")
s = s.replace("h1.innerHTML='Anthropic 教你<br><span class=\"grad\">造 AI Agent</span>';",
              "h1.innerHTML='Hamel 教你做<br><span class=\"grad\">AI Evals</span>';")

# evals 版额外清理
s = s.replace('AI Agent,Building Effective Agents,Anthropic,工作流,提示词链,路由,并行,调度者,评估循环,ACI,工具设计,零基础图解教程',
              'AI Evals,Evals,LLM judge,错误分析,错误分析四步法,二元评估,标注,trace,失败清单,CI 评估,护栏,零基础图解教程')
s = s.replace('/* Anthropic 陶土橙单一强调色 */', '/* AI 质量实验室：电光蓝与青 */')
s = s.replace('Anthropic 设计令牌（唯一色源）', 'AI 质量实验室设计令牌（唯一色源）')
s = s.replace('正文：Anthropic 5 阶段 13 步', '正文：AI Evals 62 问')
s = s.replace('段位证书：Canvas 绘制（Anthropic 设计语言）+ 三出口', '段位证书：Canvas 绘制（AI 质量实验室设计语言）+ 三出口')
s = s.replace("ctx.fillText('Anthropic FDE 团队实战手册中文图解版 · 已在 GitHub 开源',W/2+25,",
              "ctx.fillText('AI Evals FAQ 中文图解版 · 已在 GitHub 开源',W/2+25,")
s = s.replace('Anthropic FDE 团队实战手册中文图解版', 'AI Evals FAQ 中文图解版')

# ---------- 8b. 文案清理 + Evals 扫描镜品牌符号 ----------
_COPY_RULES = [
    ('原文原话：', '原话：'),
    ('原文明确说：', '关键提醒：'),
    ('原文认为', '作者认为'),
    ('原文观察到的', '一线观察到的'),
    ('原文给的核心提醒', '核心提醒'),
    ('原文恰恰说', '有意思的是'),
    ('原文：', '原文出处：'),
    ('原文总结', '原文出处：Summary'),
    ('原文：', ''),
    ('原文', ''),
]
for _old2, _new2 in _COPY_RULES:
    s = s.replace(_old2, _new2)
s = s.replace('原文出处：原文出处：', '原文出处：')

_EVALS_MARK = ('<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" focusable="false">'
               '<path d="M4 5h10M4 10h7M4 15h5" fill="none" stroke="currentColor" '
               'stroke-width="2" stroke-linecap="round"/>'
               '<circle cx="14" cy="14" r="5" fill="none" stroke="currentColor" stroke-width="2"/>'
               '<path d="m17.5 17.5 3 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>')
s = s.replace('<span class="dot">✦</span>', '<span class="dot">' + _EVALS_MARK + '</span>')
s = s.replace('<a href="#gloss"><span class="n">★</span>', '<a href="#gloss"><span class="n">Aa</span>')
s = s.replace('<a href="#exams"><span class="n">✎</span>', '<a href="#exams"><span class="n">?</span>')
s = s.replace('<div class="cert-star" aria-hidden="true">✦</div>',
              '<div class="cert-star" aria-hidden="true">E</div>')
s = s.replace('<div class="cert-star" aria-hidden="true">A</div>',
              '<div class="cert-star" aria-hidden="true">E</div>')
s = s.replace('✦ 满分 · 金卡 ✦', '满分 · 金卡')
s = s.replace('段位：我学会造了 AI 智能体', '段位：Evals 内行')

# ---------- 8b2. AI 质量实验室视觉令牌：与 Anthropic 教程彻底分离 ----------
# 骨架含多层历史覆盖样式与 Canvas 证书色值，集中映射可避免漏掉任何一处暖陶土色。
_THEME_COLORS = {
    '#D97757': '#155EEF', '#B85C3C': '#0E7490', '#C8643F': '#155EEF',
    '#E08A6B': '#84ADFF', '#A8556B': '#06B6D4', '#B9382E': '#D92D20',
    '#D9A441': '#F79009', '#5E8C6A': '#039855', '#F0EEE6': '#F3F6FB',
    '#191919': '#101828', '#5C5A55': '#475467', '#8A8780': '#667085',
    '#E3DFD5': '#D6E0EE', '#F7EDE6': '#EAF1FF', '#FBEDE6': '#EAF1FF',
    '#8B3E20': '#0B4A6F', '#B9B2A4': '#98A2B3', '#6B675F': '#475467',
    '#4A4841': '#344054', '#DCD7CB': '#D6E0EE', '#F7F5F0': '#F7F9FC',
    '#F2EFE7': '#EDF3FC', '#1F1E1B': '#0B1020', '#282622': '#131B2E',
    '#B8B4AA': '#B5C0D4', '#3A3731': '#2A3750', '#3A2B24': '#16294A',
    '#F0D9CC': '#BFDBFE', '#174ea6': '#0B4A6F', '#f5f9ff': '#ECFEFF',
    '#FAF8F3': '#F7F9FC', '#FBF2DE': '#FFFAEB', '#FAF2DE': '#FFFAEB',
    '#EEF3EC': '#ECFDF3', '#A04335': '#B42318', '#C25B4B': '#F04438',
    '#F9EAE6': '#FEF3F2', '#7C3227': '#912018', '#A97A22': '#B54708',
    '#C99A3C': '#F79009', '#77591A': '#93370D', '#6F8F79': '#12B76A',
    '#4E6E58': '#027A48', '#3C5944': '#05603A', '#B08A5A': '#06B6D4',
    '#8A6A3F': '#0E7490', '#6B4F2E': '#155E75', '#F5F0E6': '#ECFEFF',
    '#B07C6E': '#7A5AF8', '#8F5C50': '#6941C6', '#F7EBE7': '#F4F3FF',
    '#704237': '#5925DC', '#A9A297': '#98A2B3', '#777169': '#667085',
    '#F2F0EA': '#F2F4F7',
}
for _old_color, _new_color in _THEME_COLORS.items():
    s = s.replace(_old_color, _new_color)
s = s.replace('217,119,87', '21,94,239')
s = s.replace('rgba(240,238,230,.96)', 'rgba(243,246,251,.96)')
s = s.replace('rgba(31,30,27,.96)', 'rgba(11,16,32,.96)')
s = s.replace('暖陶土', 'AI 质量实验室').replace('中性陶土色', '电光蓝')
s = s.replace('陶土色系', '质量实验室色系')

_EVAL_LAB_CSS = '''
/* ---------- AI 质量实验室：冷色网格、仪器卡片、等宽数字 ---------- */
body{
  background-image:linear-gradient(rgba(21,94,239,.032) 1px,transparent 1px),
                   linear-gradient(90deg,rgba(21,94,239,.032) 1px,transparent 1px);
  background-size:32px 32px;
}
html[data-theme="dark"] body{
  background-image:linear-gradient(rgba(132,173,255,.045) 1px,transparent 1px),
                   linear-gradient(90deg,rgba(132,173,255,.045) 1px,transparent 1px);
}
.brand .logo .dot{border-radius:8px;background:var(--brand)}
.hero .tag,.hero .meta span{border-radius:8px;letter-spacing:.02em}
.hero-stats b{font-family:ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace!important}
.hero-stats>*,.readme .card,.oneline{border-radius:12px}
.hero-sign{border-radius:14px}
html[data-theme="dark"] .cert-card h3{color:var(--ink)}
'''
_labs = s.rindex('</style>')
s = s[:_labs] + '\n' + _EVAL_LAB_CSS + '\n' + s[_labs:]

# ---------- 8c. 移动端竖版图解：一屏看全，不横滑 ----------
import re as _re2
# 模板是 fde 产物，自带 20 张旧移动图 —— 先全删，再按 14 张新宽图重新生成
s = _re2.sub(r'\n?<figure class="mobile-only".*?</figure>', '', s, flags=_re2.S)
_figs = _re2.findall(r'<figure aria-label=.*?</figure>', s, _re2.S)
print('mobile figures generated:', len(_figs))
for _i, _fig in enumerate(_figs, 1):
    _mf = make_mobile_figure(_fig, _i)
    if _mf:
        s = s.replace(_fig, _fig + '\n' + _mf, 1)

_MOBILE_CSS = '''
/* ---------- 图解双版本：PC 横版 / 手机竖版 ---------- */
figure.mobile-only{display:none}
@media (max-width:640px){
  figure:not(.mobile-only){display:none}
  figure.mobile-only{display:block}
  .diagram{overflow:visible!important}
  .diagram .wm+svg{min-width:0!important;width:100%!important;height:auto!important}
  .diagram svg{width:100%!important;height:auto!important;max-width:100%!important}
}
'''
_l2 = s.rindex('</style>')
s = s[:_l2] + '\n' + _MOBILE_CSS + '\n' + s[_l2:]

# ---------- 9. 无障碍课程地图 ----------
s = re.sub(r'(<nav data-a11y-map[^>]*>).*?(</nav>)',
           lambda m: m.group(1) + ''.join('<a href="#c%d">第%d课</a>' % (i, i) for i in range(14)) +
           '<a href="#gloss">术语表</a><a href="#exams">章节测试</a><a href="#finalexam">全书测试</a>' + m.group(2),
           s, count=1, flags=re.S)

# ---------- 10. 证书画布口径 ----------
s = s.replace("ctx.fillText('造 AI Agent',W/2,305)", "ctx.fillText('AI Evals',W/2,305)")
s = s.replace("ctx.fillText('大厂怎么落地 AI',W/2,580)", "ctx.fillText('做 AI Evals',W/2,580)")

io.open(OUT, 'w', encoding='utf-8').write(s)
print('OUT:', OUT)
print('size:', len(s), 'bytes (was', orig, ')')
print('lessons:', len(LESSONS), 'quiz items:', len(quiz_items), 'gloss:', len(GLOSS))
print('boards:', {k: len(v['items']) for k, v in boards.items()})
