# 错题笔记本 —— 交接文档

> 生成时间：2026-12-04（第五批完成后更新）
> 一句话状态：**第一~五批全部完成**；第五批已在手机端（Android proot + jsdom 无头验证）落盘并本地提交，**等待从 Windows 机器 `git am` 补丁 + push 上线**。

---

## 一、这是什么

一个纯前端、完全离线的「错题笔记本」学习应用，手机竖屏优先，已部署为 PWA，可「添加到主屏幕」像 App 一样用。

- **线上地址**：https://eilo-cyber.github.io/wrongbook/
- **代码仓库**：https://github.com/eilo-cyber/wrongbook （公开仓库；GitHub 免费版只有公开仓库能开 Pages）
- **数据**：全部存在用户手机浏览器的 IndexedDB 里（含照片），无后端、无账号、不上传。
- **技术栈**：纯 HTML + CSS + JavaScript（ES modules），无框架、无构建工具；第三方库全部下载在本地 `vendor/`，离线可用。
- **界面**：简体中文、底部导航（错题 / 笔记 / 复习 / 统计）、深色模式、拇指友好（44px+ 命中区）。

---

## 二、进度总览

| 批次 | 内容 | 状态 |
|---|---|---|
| 第一批 | 首页（全部/高数/英语）、模板驱动录入、详情增删改、拍照/相册自动压缩、章节/错因筛选、关键词搜索、深色模式 | ✅ 完成 |
| 第二批 | Markdown 笔记 + KaTeX 公式、笔记关联错题、左右滑动复习 + 简化 SM-2、首页「今日待复习」数 | ✅ 完成 |
| 第三批 | 统计图表（Chart.js）、JSON 导出/导入（含图片、不覆盖）、PWA（manifest/图标/Service Worker 可安装可离线）、GitHub Pages 部署 | ✅ 完成 |
| 第四批 | 学习概览（累计错题/今日待复习/正确率/连续学习天数）、随机抽题、智能复习日历、本机错因分析 + 同类题推荐 | ✅ 完成 |
| 第五批 | 备份提醒、单词发音 + 拼写练习、高数公式渲染、复习四档 + 当日分批、抽题扩展 + 科目筛选、打卡热力图 | ✅ 完成（待推送） |

**Git 提交历史（main 分支，最新在前）：**

```
第五批：备份提醒、单词发音+拼写、错题公式、复习四档+分批、抽题扩展、打卡热力图   ← 本次（本地待推）
e947536  第四批：学习系统（学习概览/随机抽题/复习日历/错因分析+同类题推荐）
df9c113  上线验证：冒烟测试支持 BASE 环境变量，README 标注线上地址
2c3bd99  补充一键发布脚本与 README 发布方式说明
5c64601  补充 GitHub Pages 子路径部署冒烟测试
f9d5f0a  第三批：统计/备份/PWA/部署说明
b1c9b5d  第二批：Markdown 笔记 + KaTeX + 滑动复习（简化 SM-2）
376413b  第一批：首页/录入/详情/图片/筛选搜索/深色模式
```

> **推送前注意**：Windows 工作树里原有的 `js/srs.js`、`js/learning.js` 半成品改动，已被第五批提交里的完整实现取代；应用补丁前请先丢弃这两个文件的本地改动（`git checkout -- js/srs.js js/learning.js`），否则会冲突。

---

## 三、第五批做了什么（每项的行为与位置）

| # | 功能 | 行为 | 主要文件 |
|---|---|---|---|
| 1 | 数据自动备份提醒 | 首页横幅：有 ≥3 条记录且「从没备份过」或「距上次导出 >7 天」时出现；点横幅去统计页导出，点「稍后」3 天内不再出现；导出成功自动记录时间 | `js/backup.js`、`js/views/home.js`、`css/app.css` |
| 2 | 单词发音 + 拼写练习 | 单词/长难句详情页有 🔊 按钮（单词只读第一个空格分隔的英文词，长难句读整句）；首页有「拼写练习」横幅 → `#/spell` 页面：显示中文释义 + 🔊 + 输入框，判对错后记入记忆曲线与学习统计 | 新增 `js/tts.js`、`js/views/spell.js`；改 `detail.js`、`router.js`、`home.js`、`icons.js` |
| 3 | 高数公式渲染 | 高数错题的题干/我的答案/正确答案在详情、复习、抽题三处都用 KaTeX 渲染 `$...$`；英语内容不渲染公式（避免把 `$5` 当公式）。做法：`escapeHtml` 后对带 `data-math` 的节点调 `renderMath` | `detail.js`、`review.js`、`quiz.js`（复用 `markdown.js` 的 `renderMath`） |
| 4 | 复习四档 + 当日分批 | 复习卡片：整行「显示答案」+ 一行四个按钮 `忘了/模糊/会了/轻松`（`data-rate=again/hard/good/easy`）；左滑=忘了、右滑=会了；每复习 20 张出现「本组已复习 20 张，还剩 N 张」休息页（继续 / 今天先到这里） | `js/srs.js`（四档算法）、`js/learning.js`（四档→对错映射）、`views/review.js`、`css` |
| 5 | 抽题扩展 + 科目筛选 | 抽题池从「只会高数」扩展为全部类型，科目 segmented（全部/高数/英语）；先打乱再按 `review.repetitions` 升序稳定排序（不熟的先抽），最多 20 题；每道题显示真实类型 pill；英语题作答提示改为「先回忆再把答案写下来」 | `js/views/quiz.js`、`css` |
| 6 | 学习打卡热力图 | 统计页「复习日历」下方新增 15 周 × 7 天热力图：每格 = 当天学习次数，0/1/2-3/4-5/6+ 五档深浅，未来日期留空，脚注显示「共 N 天有学习记录 · M 次」与色阶图例 | `js/views/stats.js`、`css`（`--hm0..4` 变量） |

---

## 四、目录结构（完整）

```
wrongbook/
├── index.html            # 应用外壳：语言/主题预处理/KaTeX CSS/依赖 defer 脚本/module app.js
├── manifest.webmanifest  # PWA：name 错题笔记本, display standalone, portrait, scope "./"
├── sw.js                 # Service Worker：预缓存(40 项) + 网络优先(navigate)/缓存优先(其余)，CACHE_NAME=cuotiben-v3
├── README.md             # 面向用户：本地预览 + 手机安装 + 发布说明
├── HANDOVER.md           # 本文件
├── 启动预览.bat          # 一键本地预览（起 http.server 并打印局域网 IP 供手机访问）
├── 部署到GitHub.bat      # 一键 git 推送 + 提示开 Pages
├── make_icons.py         # 用 Pillow 生成图标（icon-192/512/maskable）
├── .gitignore            # 忽略 .dev/shots/ 与 .dev/question.png
├── css/
│   ├── base.css          # 设计令牌（浅色/深色：含 --warn/--warn-soft/--easy/--hm0..4）、reset、通用组件
│   └── app.css           # 全部页面样式（末尾「第五批」段落：备份横幅/四档评分/分批休息/拼写页/热力图）
├── js/
│   ├── app.js            # 入口：initTheme → 同步注册 SW → openDB → startRouter
│   ├── router.js         # 哈希路由 + 视图生命周期 canLeave/destroy/afterMount；已注册 #/spell
│   ├── db.js             # IndexedDB 封装：DB/事务/CRUD/图片分表/笔记/meta
│   ├── store.js          # 领域逻辑：make/update/save/remove、筛选、统计、applyReview、笔记
│   ├── templates.js      # 模板配置（唯一数据源）：TYPES + SUBJECTS + CAUSES + 表单/搜索/复习布局 helper
│   ├── icons.js          # 内联 SVG 图标表 + icon(name)（第五批新增 volume / spell）
│   ├── theme.js          # 深色模式（localStorage 偏好 + 跟随系统 + 切换）
│   ├── utils.js          # $/$$/uid/escapeHtml/normalizeText/debounce/formatRelativeTime 等
│   ├── ui.js             # toast/底部面板/确认框/操作菜单/lightbox/renderBottomNav
│   ├── image.js          # 拍照/相册压缩（createImageBitmap→canvas→JPEG 0.82，最长边 1600）
│   ├── markdown.js       # marked + KaTeX 渲染：renderMarkdown/renderMath/renderMarkdownWithMath
│   ├── srs.js            # 记忆曲线：RATING(四档)/RATING_META/normalizeReview/scheduleReview/dueQueue
│   ├── charts.js         # Chart.js 封装：palette/makeDoughnut/makeBar/destroyCharts
│   ├── backup.js         # JSON 导出/导入 + 备份提醒状态（markBackedUp/getBackupStatus/shouldRemindBackup）
│   ├── learning.js       # 学习统计：loadLearningStats/recordReview/accuracy/currentStreak/dayCounts/dayCount
│   ├── tts.js            # 浏览器 TTS：speak/stopSpeaking/firstWord/speechSupported
│   └── views/
│       ├── home.js       # 首页（列表/搜索/筛选/科目切换/复习与抽题与拼写与备份横幅/FAB/新建）
│       ├── editor.js     # 录入/编辑表单（由 templates.js 自动生成，含拍照压缩）
│       ├── detail.js     # 详情（查看/编辑/删除/图片墙/发音按钮/公式）
│       ├── notes.js      # 笔记列表
│       ├── noteEdit.js   # 笔记 新建/编辑/预览（Markdown+KaTeX+关联错题）
│       ├── quiz.js       # 随机抽题（遮答案→作答→判对错；全类型 + 科目筛选 + 不熟优先 + 公式）
│       ├── spell.js      # 拼写练习（释义/发音 → 拼写 → 判对错 → 完成页）
│       ├── review.js     # 滑动复习 + 四档评分 + 每 20 张分批休息 + 公式
│       └── stats.js      # 统计（概览卡/图表/复习日历/打卡热力图/错因分析/备份）
├── vendor/
│   ├── katex/            # KaTeX 0.16.11（katex.min.css / katex.min.js / auto-render.min.js / fonts/）
│   ├── marked/           # marked 12.0.2（marked.min.js，设 globalThis.marked）
│   └── chartjs/          # Chart.js 4.4.7（chart.umd.js，设 globalThis.Chart）
├── icons/                # favicon.svg / icon-192.png / icon-512.png / icon-maskable-512.png
└── .dev/
    ├── test.mjs          # 第一批 Playwright 回归
    ├── test-batch2.mjs   # 第二批回归
    ├── test-batch3.mjs   # 第三批回归
    ├── test-batch4.mjs   # 第四批回归
    ├── test-batch5.mjs   # 第五批回归（新增；支持 BASE / PLAYWRIGHT_PATH / BROWSER_PATH 环境变量）
    ├── test-subpath.mjs  # 子路径/线上冒烟（BASE 环境变量）
    └── shots/            # 测试截图（git 忽略）
```

---

## 五、数据模型（重要，改代码别改错）

**IndexedDB**：库名 `cuotiben-db`，版本 1，四个 object store：

| store | keyPath | 索引 | 记录结构 |
|---|---|---|---|
| `items` | `id` | `subject` / `type` / `createdAt` / `updatedAt` / `dueAt` | 见下 |
| `images` | `id` | `itemId` | `{ id, itemId, blob, mime, width, height, createdAt }` |
| `notes` | `id` | `updatedAt` / `linkedItemIds`(multiEntry) | `{ id, type:'note', subject, title, content, linkedItemIds[], createdAt, updatedAt }` |
| `meta` | `key` | — | `{ key, value }`（注意：**key→value 包装**，`getMeta(key)` 返回 `value`，`setMeta(key,value)` 存 `{key,value}`） |

**item 通用字段**：`id`、`subject`（math/english）、`type`（math_wrong/english_word/english_sentence）、`createdAt`、`updatedAt`。

**item 复习字段**：`review = { ease, interval, repetitions, lapses, dueAt, lastReviewedAt }`（初始 2.5/0/0/0/now/null），顶层 `dueAt` 是 `review.dueAt` 的镜像，`images` 是图片 id 数组。

**meta 键：**
- `learning`：`{ good, again, studyDates: ['YYYY-MM-DD'], dayCounts: { 'YYYY-MM-DD': 次数 } }`
  - 正确率 = good/(good+again)；「会了/轻松」记为 good，「忘了/模糊」记为 again。
  - 连续天数看 `studyDates`；热力图看 `dayCounts`（旧数据没有 `dayCounts` 时 `loadLearningStats` 会按 `studyDates` 补 1）。
- `lastBackupAt`：最近一次导出成功的时间戳（毫秒）。
- `backupReminderDismissedAt`：首页备份横幅点「稍后」的时间戳（毫秒）。

**模板配置 `templates.js` 的 `TYPES`**：三种类型（math_wrong / english_word / english_sentence），每份含 `fields`（text/textarea/chips/images 四类，含 required/rows/datalist/options）、`review: { front:[字段], back:[字段], tags:[字段] }`、`titleKey/subtitleKey`。`getReviewLayout(typeId)` 返回 front/back/tags，是复习页和抽题页的字段来源。

**srs.js 四档算法**（`scheduleReview`，四档都不改 `updatedAt`）：

| 档 | repetitions | interval | ease |
|---|---|---|---|
| again 忘了 | 0（+lapses） | 1 天 | −0.2（下限 1.3） |
| hard 模糊 | +1 | 首次 1 天，之后 ×1.2 | −0.05（下限 1.3） |
| good 会了 | +1 | 1 → 6 → interval×ease | +0.1（上限 2.8） |
| easy 轻松 | +1 | 2 → 7 → interval×ease×1.3 | +0.15（上限 3.0） |

---

## 六、第三方库（离线）

- KaTeX 0.16.11 → `vendor/katex/`（含 `fonts/`，`katex.min.css` 用相对路径 `fonts/` 引用）
- marked 12.0.2 → `vendor/marked/marked.min.js`
- Chart.js 4.4.7 → `vendor/chartjs/chart.umd.js`

三者都在 `index.html` 里以 `<script defer>`（marked/katex/auto-render/chart）加载，位于 `module ./js/app.js` **之前**，保证 `globalThis.marked/katex/renderMathInElement/Chart` 就绪。动画公式 `renderMathInElement` 的真实路径是 `package/dist/contrib/auto-render.min.js`。

---

## 七、本地开发与测试

**Windows 本机环境（关键路径）：**

| 用途 | 路径 |
|---|---|
| Python（含 Pillow） | `C:/Users/Lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/python.exe` |
| 浏览器 Edge | `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` |
| Playwright 1.65.2 | `C:/Users/Lenovo/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright`（用 `createRequire` 加载，不装本地依赖） |
| **真实 Git（推送必须用它）** | `C:/Program Files/Git/cmd/git.exe`（带 Git Credential Manager） |
| 捆绑 git（无 GCM，只能本地 commit，取不到凭据） | ops bash 里的 `git` |

**本地预览**：双击 `启动预览.bat`，或
```
cd wrongbook
"C:/Users/Lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/python.exe" -m http.server 8123 --bind 127.0.0.1
```
浏览器打开 `http://127.0.0.1:8123/`。

**跑测试**（先起上面的 server，再）：
```
cd wrongbook
node .dev/test.mjs            # 第一批
node .dev/test-batch2.mjs     # 第二批
node .dev/test-batch3.mjs     # 第三批
node .dev/test-batch4.mjs     # 第四批
node .dev/test-batch5.mjs     # 第五批（新增）
```
测试统一：Playwright + Edge，viewport 390×844（dsf2/isMobile/hasTouch/locale zh-CN），另测 360×800 无横向溢出。测试用 `page.evaluate` 直接清空并写入 IndexedDB 做 seed。`test-batch5.mjs` 支持 `BASE` / `PLAYWRIGHT_PATH` / `BROWSER_PATH` 环境变量覆盖，换机器也能跑。

**线上冒烟**：`BASE="https://eilo-cyber.github.io/wrongbook/" node .dev/test-subpath.mjs`

**手机端无浏览器时的替代验证**：第五批是在 Android proot 环境里做的（没有 Edge/Playwright），用 `jsdom + fake-indexeddb` 直接加载 `js/` 模块跑真实视图（首页横幅、四档复习、分批、抽题筛选、公式渲染调用、热力图、拼写流程、路由），另外做了 `node --check` 与静态 import/icon 检查。到 Windows 后仍应跑一遍上面的 Playwright 回归再推。

---

## 八、部署流程（已配好，以后只需两步）

1. **提交**：`git add -A && git commit -m "..."`（本地 commit 可用捆绑 git）。
2. **推送**（必须用真实 Git，才有 GCM 自动取 GitHub 凭据）：
   ```
   "C:/Program Files/Git/cmd/git.exe" push origin main
   ```
   推送后 GitHub Pages 自动发布到 https://eilo-cyber.github.io/wrongbook/，约 1 分钟内生效（个别文件偶有几十秒 CDN 延迟，重试即可）。

**第五批的推送方式（本次在手机端完成，未推送）**：把 `wrongbook-第五批.patch` 拷到 Windows 的仓库根目录，先丢弃旧的两处半成品改动，再应用：
```
"C:/Program Files/Git/cmd/git.exe" checkout -- js/srs.js js/learning.js
"C:/Program Files/Git/cmd/git.exe" am wrongbook-第五批.patch
"C:/Program Files/Git/cmd/git.exe" push origin main
```

**凭据/身份**：git 身份 `elio-cyber / 2981539884@qq.com`；Windows 凭据管理器存有 GitHub for Visual Studio 的账密（账号 `eilo-cyber`，用户拼写与 git 身份略不同 `eilo` vs `elio`）。GitHub 令牌可用 `printf 'protocol=https\nhost=github.com\n\n' | GIT_TERMINAL_PROMPT=0 "C:/Program Files/Git/cmd/git.exe" credential fill` 非交互取出（用完即弃）。

**Service Worker 版本**：`sw.js` 里 `CACHE_NAME`。当前 `cuotiben-v3`（第五批新增 `js/tts.js`、`js/views/spell.js` 并 bump）。**每次新增/删除文件都要：① 更新 `PRECACHE_URLS`；② bump CACHE_NAME**（如 `v4`），否则老用户拿不到新文件。

---

## 九、关键约定与踩过的坑（接手必读）

1. **meta 记录是 `{key, value}`**，不是平铺。读 `getMeta(k)` 得到 `value`；写 `setMeta(k, value)`。
2. **SW 注册必须在 `await openDB()` 之前同步执行**（`app.js` main 顶部）。曾经写在 `window load` 且置于 await 之后，导致 load 事件已过、SW 永不注册，离线失效。
3. **只有 4 个主页面有底部导航**（home/notes/review/stats）。detail/editor/note 等下沉页没有底部导航，用左上返回键；quiz 与 spell 目前也带底部导航 + 返回键（照 quiz 结构做的），改导航时注意这层不一致。
4. **`scheduleReview` 不修改 `updatedAt`**（避免打乱首页按更新时间排序）。
5. **图片**：Blob 存 `images` 表，item 只存 `images` id 数组；展示用 `URL.createObjectURL`，视图 `destroy()` 里必须 revoke。
6. **公式渲染**：`escapeHtml` 不转义 `$`，所以「先 innerHTML=escapeHtml(文本)，再对含 `$` 的容器调 `renderMath`」即可渲染 KaTeX，且不破坏 XSS 防护。**只对 `item.subject === 'math'` 的文本节点加 `data-math`**，不要对英语开公式（`$5` 会被当公式）。
7. **导入不覆盖**：按 `item.id`/`note.id` 判存在，存在则跳过。
8. **测试里「这条记录不存在」是有意触发的错误路由**，控制台/页面错误断言需排除它。
9. **`currentStreak`** 语义：今天学过从今天起算，否则昨天学过从昨天起算，否则 0。
10. **CDN 下载**：jsdelivr/unpkg 直连不稳，历史上用 npm registry tarball + Python tarfile 提取本地 `vendor/`；MSYS 的 `/tmp/` 与 Windows 原生 Python 的 `/tmp/` 不同路径，下载到相对路径才两边都能读。
11. **四档 → 对错映射只在一处**：`learning.js` 的 `recordReview`（good/easy→good，again/hard→again）和 `srs.js` 的 `isCorrectRating`。页面上的 tally 也要用同一规则，否则完成页统计和「正确率」会不一致。
12. **热力图数据兼容**：老数据只有 `studyDates`，`loadLearningStats` 会补 `dayCounts[key]=1`；新增学习记录时必须同时维护 `studyDates` 与 `dayCounts`。
13. **备份提醒是本地状态**：`exportBackup()` 成功后自动 `markBackedUp()`；首页横幅判断在 `shouldRemindBackup()`（≥3 条 + 超 7 天 + 3 天内没点「稍后」）。
14. **拼写判对规则**：忽略大小写、空格、标点，只比较英文字母；单词字段可能写成 `derive /dɪˈraɪv/ v.`，比较时接受第一个空格分隔词，也接受整段写法。
15. **详情/复习/抽题的公式要在 `innerHTML` 之后再调 `renderMath`**（对 `el.querySelectorAll('[data-math]')` 逐个渲染），否则节点还不在 DOM 里。
16. **CSS 变量**：四档评分用 `--danger/--warn/--success/--easy`，热力图用 `--hm0..--hm4`，深浅色各一套，定义在 `css/base.css`；`.hidden` 是 `display:none !important`。

---

## 十、下一步建议

1. **推送第五批**（见第八节），推送后跑 `BASE="https://eilo-cyber.github.io/wrongbook/" node .dev/test-subpath.mjs` 冒烟。
2. 在 Windows 上跑一遍 `.dev/test.mjs` / `test-batch2~5.mjs`，确认旧功能没回归（重点看复习页四档改动后 batch2 的滑动/评分、batch4 的学习统计）。
3. 真机验收清单：手机上导出备份后首页横幅是否消失；单词详情点 🔊 是否有声（iOS Safari 首次需用户手势，已由按钮点击触发）；热力图在深色模式下的对比度；拼写练习在英文键盘下的输入体验。
4. 可选的第 6 批想法：错题「相似题」自动推荐升级为按错因 + 章节打分排序；笔记反向引用到详情页；PWA 更新提示（第五批明确跳过的第 7 项）；导出为 PDF/图片分享。

---

## 附：第五批改动清单

- **新增**：`js/tts.js`、`js/views/spell.js`、`.dev/test-batch5.mjs`
- **修改**：`js/srs.js`（四档算法 + RATING_META + isCorrectRating）、`js/learning.js`（四档映射 + dayCounts + dayCount）、`js/views/review.js`（四档按钮/分批/公式）、`js/views/quiz.js`（全类型/科目筛选/不熟优先/公式/类型 pill）、`js/views/detail.js`（发音按钮/公式）、`js/views/home.js`（拼写横幅/备份横幅）、`js/views/stats.js`（热力图）、`js/backup.js`（备份提醒状态）、`js/router.js`（#/spell）、`js/icons.js`（volume/spell）、`css/base.css`（--warn/--easy/--hm0..4 令牌）、`css/app.css`（第五批样式段）、`sw.js`（bump v3 + 预缓存两个新文件）
- **提交参考**：`第五批：备份提醒、单词发音+拼写、错题公式、复习四档+分批、抽题扩展、打卡热力图`