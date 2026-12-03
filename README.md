# 错题笔记本

手机优先的本地网页应用：管理高数错题、英语单词和长难句，支持拍照录入、Markdown 笔记（含数学公式）、滑动复习（四档间隔重复）、单词发音与拼写练习和统计图表（含学习打卡热力图）。纯 HTML/CSS/JS，无需服务器和构建工具，数据全部保存在本机浏览器（IndexedDB，含照片），离线可用，可添加到主屏幕像 App 一样使用。

> 已发布上线：**https://eilo-cyber.github.io/wrongbook/** —— 手机浏览器打开后，按下方「添加到主屏幕」的方法即可安装使用，离线也能打开。

## 在电脑上本地打开

双击 `启动预览.bat`，会自动启动一个本地服务器并打开浏览器。也可以用任意静态服务器打开本目录（注意：直接双击 `index.html` 打不开，需要走本地服务器，`启动预览.bat` 已帮你处理）。

## 在手机上使用并添加到主屏幕

1. 手机和电脑连同一个 Wi-Fi。
2. 电脑上运行 `启动预览.bat`，记下窗口里显示的「IPv4 地址」（形如 `192.168.x.x`）。
3. 手机浏览器访问 `http://192.168.x.x:8000`。
4. 添加到主屏幕：
   - **iPhone（Safari）**：点底部「分享」按钮 → 选择「添加到主屏幕」。
   - **Android（Chrome）**：点右上角「⋮」菜单 → 选择「安装应用」或「添加到主屏幕」。

## 部署到 GitHub Pages

这些步骤需要你的 GitHub 账号，请按顺序操作：

1. 在 GitHub 上新建一个仓库（New repository）：名称随意，比如 `wrongbook`，可见性建议选 **Private（私有）**——因为你的错题数据虽然存本机，但代码公开也无妨，不过私有更稳妥。
2. 发布代码，任选一种方式：
   - **方式一（推荐，最省事）**：双击本目录的 `部署到GitHub.bat`，按提示粘贴仓库地址即可；首次会弹浏览器让你登录并授权 GitHub。
   - **方式二（手动）**：在 GitHub 下载安装 [GitHub Desktop](https://desktop.github.com/)（免费官方工具），点「Add an existing repository」选择本文件夹，再点「Publish repository」推到刚建的仓库。
3. 打开该仓库的 **Settings → Pages**：
   - 「Source」选择 **Deploy from a branch**；
   - 「Branch」选择 **main**，文件夹选 **/ (root)**，点 **Save**。
4. 等一两分钟，GitHub 会给你一个网址，形如 `https://你的用户名.github.io/wrongbook/`。用手机打开这个网址，即可按上面「添加到主屏幕」的方法安装。

> 数据说明：你的错题、笔记和照片只存在你当前使用的浏览器里，换个浏览器或换台设备是看不到的。请定期在 App 的「统计」页点「导出全部」（超过 7 天没备份，首页会提醒你），把 JSON 备份文件保存好；换设备后用「导入 JSON」即可恢复（不会覆盖已有数据）。

## 目录结构

```
index.html          入口页
manifest.webmanifest PWA 清单
sw.js               Service Worker（离线缓存）
css/                样式
js/                 应用逻辑（数据层 / 视图 / 路由等）
vendor/             本地第三方库（KaTeX、marked、Chart.js）
icons/              应用图标
```