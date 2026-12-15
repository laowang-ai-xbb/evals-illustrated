<div align="center">

# Hamel 教你做 AI Evals

**基于 Hamel Husain 与 Shreya Shankar 的《AI Evals: Everything You Need to Know》，把已有 5000+ 学员的 AI Evals 课程方法论，拆成一条零基础也能跟走的中文图解学习路线。**

[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![format](https://img.shields.io/badge/format-Interactive%20HTML-orange)](https://laowang-ai-xbb.github.io/evals-illustrated/)
[![lang](https://img.shields.io/badge/语言-简体中文-blue)](#)
[![level](https://img.shields.io/badge/难度-零基础-success)](#)
[![source](https://img.shields.io/badge/来源-Hamel%20&%20Shreya-lightgrey)](https://hamel.dev/blog/posts/evals-faq/)

<img src="assets/cover-evals-a.png" alt="Hamel AI Evals 中文图解课封面：5000+ 学员的实战方法" width="720">

[在线阅读](https://laowang-ai-xbb.github.io/evals-illustrated/) ·
[下载单文件 HTML](https://github.com/laowang-ai-xbb/evals-illustrated/releases) ·
[小红书 @老王AI瞎bb](https://www.xiaohongshu.com/user/profile/56fe2edf4775a72b03563fdc)

</div>

---

## 一句话说明

这是一份**零基础中文图文教程**：把 Hamel Husain 与 Shreya Shankar 的《AI Evals: Everything You Need to Know》（62 问 FAQ）改写成 14 节循序渐进的图解课。它回答的是一个具体问题——**你的 AI 产品到底好不好用，怎么用数据证明、怎么持续盯住**。

- 面向读者：完全零基础、不要求编程经验
- 内容主线：错误分析四步法 → 二元评估 → LLM judge 验收（TPR/TNR）→ CI 与生产双轨
- 呈现形式：单文件 HTML + 14 张原创图解（PC 横版 / 手机竖版）+ 45 张术语白话卡 + 82 道自测题

## 这份教程讲什么？

原始内容来自 Hamel Husain 与 Shreya Shankar 的《[AI Evals: Everything You Need to Know](https://hamel.dev/blog/posts/evals-faq/)》。Hamel 拥有 20+ 年机器学习经验，曾任职 GitHub 与 Airbnb，参与过早期用于 OpenAI 代码理解的大语言模型研究；两人联合授课的 AI Evals 课程已有 5000+ 学员，来自 OpenAI、Anthropic、Google 等 500+ 公司。本仓库不是逐字翻译，而是按零基础读者的认知顺序重新组织，补齐了大量图解和白话解释。

| 章节 | 核心问题 | 你会看到 |
| :-- | :-- | :-- |
| 起步 | Evals 是什么，怎么开始？ | 模型跑分 vs 产品评估、30 分钟看 20 条数据的最低配 |
| 核心方法 | 评估的地基是什么？ | 错误分析四步法、数据量三笔账、二元判定 |
| 自动化 | judge 怎么养怎么验？ | LLM judge 养成四步、TPR/TNR、现成指标的坑 |
| 人的组织 | 谁来标数据？ | 仁慈独裁者、对齐会、Kappa、自建标注工具 |
| 运行与专项 | 上线后怎么盯？ | CI 考卷与生产监控、护栏与评估器、RAG/编码/Agent 专项 |

**贯穿全书的一条铁律**：先看失败，再出考卷——所有评估都应该从你亲眼看到的失败里长出来，而不是从想象或现成指标里来。

## 为什么值得读

- **一线实战方法论**：不是论文综述，是已有 5000+ 学员的课程 FAQ 合集，观点鲜明不骑墙
- **零基础友好**：每个黑话都有白话卡，每张图都有生活化比喻
- **双端阅读体验**：每张图解都提供 PC 横版和手机竖版，手机上不用左右滑动
- **边学边测**：82 道题、章节测试、全书测试，学完可领结课证书
- **无障碍**：完整的语义地标、ARIA 标注、键盘导航、读屏支持
- **离线可用**：单个 HTML 文件，双击即开，不联网、不安装

## 快速开始

1. **在线看**：打开 <https://laowang-ai-xbb.github.io/evals-illustrated/>
2. **本地看**：下载 `index.html`（单文件完整版，头像已内联），浏览器直接打开
3. **小工具版**：下载 `AI-Evals-小红书小工具.zip`，入口 `index.html` 在 zip 根目录，脚本已外置、外链已去除
4. **自己构建**：见下文「生成脚本链」

## 目录结构

```
evals-illustrated/
├── index.html                          # 单文件完整教程（GitHub Pages 入口）
├── AI-Evals-零基础图解教程.html          # 同源完整版（便于本地下载）
├── AI-Evals-小红书小工具.zip             # 小红书小工具版
├── AI-Evals-icon与封面.zip              # icon ×2 / 封面 ×2
├── assets/                             # README 与发布用图标、封面 PNG
├── evals-minitool/                     # 小工具解包目录
│   ├── index.html
│   ├── app.js
│   └── avatar.png
├── evals-core/                         # 生成工程
│   ├── build.py                        # 主构建脚本
│   ├── content.py / lessons.py / extra_bank.py  # 内容与题库
│   ├── mobile_figs.py / ghpath.py      # 移动图解 / GitHub mark 渲染
│   ├── pack.py / verify.cjs            # 打包与回归（67 项）
│   ├── make_assets.py                  # 图标封面生成
│   ├── evals_body.txt                  # 原作纯文本备份
│   └── page.html                       # 原作网页备份
├── llms.txt                            # 给 AI 爬虫的站点索引
└── LICENSE                             # MIT
```

## 生成脚本链

```
evals_body.txt（官方原文，62 问）
   ↓ 人工提炼 5 章 14 课
content.py    —— SVG 图解生成器 + 课程/术语/自测组件
lessons.py    —— 14 课内容数据
extra_bank.py —— 51 道补充题
build.py      —— 注入教程骨架 → 单文件 HTML
pack.py       —— 脚本外置 + 去外链 → 小工具 zip
verify.cjs    —— 67 项回归测试
```
重建命令：`python evals-core/build.py && python evals-core/pack.py && node evals-core/verify.cjs`

## 常见问题（FAQ）

**需要编程基础吗？** 不需要。所有专业名词都有大白话解释，图解承担主要讲解任务。

**Evals 是什么？** 给 AI 产品做的「考试」：用一批真实例子检查它有没有干你要它干的活。这门课教你从零建立这套考试。

**内容是最新的吗？** 基于原文 2026 年 9 月发布、11 月修订版整理，是 Hamel 与 Shreya 目前最完整的公开表述。

**可以商用或二次传播吗？** 可以，MIT 协议。原作署名归 Hamel Husain 与 Shreya Shankar。

**手机上能看吗？** 可以。每张图解都有专门适配手机的竖版，不需要横向滑动。

## 作者与致谢

**老王AI瞎bb** —— 把复杂的 AI 知识讲成人话。
- GitHub: [@laowang-ai-xbb](https://github.com/laowang-ai-xbb)
- 小红书: @老王AI瞎bb

原作：[AI Evals: Everything You Need to Know](https://hamel.dev/blog/posts/evals-faq/)，作者 Hamel Husain、Shreya Shankar。

## 关键词 / Topics

`ai-evals` `evals` `llm-evals` `llm-as-a-judge` `error-analysis` `ai-quality` `llm` `ai-agent-tutorial` `visual-guide` `chinese` `education` `evaluation` `hamel-husain` `shreya-shankar` `ai-product` `llm-testing` `ai-quality-assurance` `machine-learning`

## License

[MIT](LICENSE) © laowang-ai-xbb
