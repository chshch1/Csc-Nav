<div align="center">

<img src="icons/128.png" width="76" height="76" alt="Csc-Nav Logo" />

# 灵动导航 · 书签管家

<p align="center">
  <strong>Chrome 新标签页书签导航 · MV3 扩展</strong>
</p>

<p align="center">
  <a href="https://github.com/chshch1/Csc-Nav/releases/latest">
    <img src="https://img.shields.io/github/v/release/chshch1/Csc-Nav?label=Release&color=006874&logo=github&style=flat" alt="Release" />
  </a>
  <a href="https://developer.chrome.com/docs/extensions/develop/migrate">
    <img src="https://img.shields.io/badge/Manifest-V3-4285F4?style=flat&logo=googlechrome&logoColor=white" alt="Manifest V3" />
  </a>
  <a href="https://www.javascript.com">
    <img src="https://img.shields.io/badge/Vanilla%20JS-ES2020-F7DF1E?style=flat&logo=javascript&logoColor=black" alt="Vanilla JS" />
  </a>
  <a href="https://github.com/chshch1/Csc-Nav/actions">
    <img src="https://img.shields.io/github/actions/workflow/status/chshch1/Csc-Nav/build-crx.yml?label=Build&color=2EA44F&logo=githubactions&logoColor=white&style=flat" alt="Build" />
  </a>
  <a href="https://github.com/chshch1/Csc-Nav/tree/main/tests">
    <img src="https://img.shields.io/badge/Tests-318%20passed-3DDC84?style=flat&logo=mocha&logoColor=white" alt="Tests" />
  </a>
</p>

</div>

---

## 📖 项目简介

**灵动导航（Csc-Nav）** 把「新标签页」变成一面个人书签墙：卡片式排布常用网址，文件夹归类，拖拽调序，本地搜索直达，外观可调，数据可备份。纯前端、无后端、零埋点，所有内容只留在本机浏览器里。

- **原生 JS + CSS**，零框架、零构建、零运行时依赖；`manifest_version: 3`，用 `chrome_url_overrides.newtab` 直接接管新标签页。
- **不依赖网络**：图标字体、默认背景图全部本地打包，离线打开一样完整；只有主动点备份时才连坚果云。
- **本地存储双写**：`localStorage` 为主，`chrome.storage.local` 异步镜像一份，清缓存或换配置后可自动回填。镜像范围是 `bookList` / `nav_settings` / 背景设置 / `icon_map` / `manual_icon_map` 五项；**WebDAV 账号与应用密码、搜索历史、自动备份日期只在 `localStorage`，不进镜像**（凭据不外扩，代价是清缓存后需要重填一次）。
- **可回归**：318 项断言（35 项静态检查 + 283 项 jsdom）+ 真 Chromium 冒烟 11 项，CI 在打包前必跑。

> 本项目基于「灵动导航 2.3.0」（作者 chshch）重写而成，本仓库自 v0.1.0 起独立起版。

---

## ✨ 功能

### 卡片与目录

- **双类型卡片**：书签卡显示名称 + 域名，文件夹卡显示子项数量；图标见下节「卡片图标」，卡片删除时图标回收进池。
- **增 / 改 / 删**：弹窗录入，逐字段校验（红绿提示、Enter 提交）；网址只填 `baidu.com`、`192.168.1.10:5000` 这类裸地址会自动补成 `https://`，`javascript:` / `data:` 一律拒绝；删除两步确认，删除文件夹级联删除其下全部内容。
- **文件夹导航**：点卡片进入、`Backspace` 返回上级、顶部按钮自动变「主页」；单层目录，不做无限嵌套。
- **拖拽排序**：拖动调整位置与跨目录顺序；拖到文件夹卡片上停留 0.8 秒弹确认后移入。
- **打开方式**：左键 = 新前台标签；`Ctrl`/`⌘` + 左键、中键 = 后台标签；`Shift` + 左键 = 新窗口。
- **右键菜单**：
  - 书签卡：打开 / 后台打开 / 复制链接 / 选择图标 / 修改 / 删除 / 移入文件夹（在文件夹内则为「移出到主页」）
  - 文件夹卡：打开 / 打开全部 / 选择图标 / 修改 / 删除
  - 空白处：主页是「打开全部 / 添加 / 目录」，进到文件夹里则是「添加 / 目录 / 打开全部 / 主页」
- **「打开全部」**：把该层书签一次性开进后台标签页，只开一层、不递归、不含子文件夹；主页上的「打开全部」只算根级书签，子文件夹里的不展开。

### 卡片图标

两档随时切换，设置面板里一键生效；右键单张卡片可单独指定。

- **自动（默认）**：读取 Chrome 本机图标缓存里的真实站点图标；取不到、加载失败、或 Chrome 统一返回的那张灰色默认地球图时，回退到按名称哈希分配的内置图标，不会让一排卡片长得一模一样。
- **手动**：只用手动指定的图标 + 内置图标池，不请求站点图标，风格统一。
- **图标库**：右键卡片 →「选择图标」打开选择器，104 个内置图标一屏铺开（不限高、不滚动）。
  - 已被别的卡片手选走的图标**照样显示**，用琥珀色高亮 + 右上角小圆点标出，悬停写明「XX 正在用这个图标」；
  - 点它就把图标从原卡片释放过来：本卡接管，原卡回到自动；
  - 顶部三个按钮：使用站点图标 / 恢复自动 / **全部恢复**（清空所有手动图标）。
- **同站点只留一张站点图标**：Chrome 的图标缓存按 origin（协议 + 主机 + 端口）存，同一 origin 的卡片拿到的必然是同一张图，一排十来张卡会长得一模一样（同一个 NAS 下的多个应用最典型）。现在同一 origin 只有排在最前的那张用站点图标，其余改用各自的内置图标；端口不同视为不同应用，各自的图标保留。手动指定「使用站点图标」的卡片不参与去重。
- **手选过的图标不会再被自动分配**：自动分配只从「池子里既没自动用过、也没被手动选走」的图标里挑；清掉手动指定后那个图标会回到池子里。
- 文件夹图标固定为黄色文件夹，不受档位影响。
- 站点图标先隐形、确认不是默认地球图后再显示，避免一批灰地球闪一下；换掉之后还会后台复查一次，真图标抓到了自动换回来。
- **大批量卡片的加载顺序**：卡片超过 200 张时，首屏之外的站点图标延迟到滚动接近时再请求（`IntersectionObserver`，提前 300px 触发）；超过 300 张时卡片本身也分帧插入，不做一次性 DOM 全量创建。800 条书签实测（1440×900）：首张卡片出现从约 4.4 秒降到 1.0 秒，首次加载发出的站点图标请求从 801 次降到 65 次（滚到底逐步补到 129 次）。

> 手动指定单独存于 `manual_icon_map`，与自动分配的 `icon_map` 分开，避免把旧图标误判成「手动指定」导致站点图标永远出不来。

### 搜索

- **本地搜索优先**：名称 / URL / 域名模糊匹配，200ms 防抖，下拉建议最多 5 条卡片 + 5 条历史，命中片段高亮。
- **命中排序**：完全同名 → 名称前缀 → 拼音首字母前缀 → 名称包含 → 拼音首字母包含 → 域名 / URL 包含，逐级兜底，前缀命中永远排最前。
- **拼音首字母**：中文名可只输首字母，`hxgy` 就能搜到「化学工业」。用 AOSP HanziToPinyin 的 411 个拼音边界表 + `Intl.Collator('zh-CN')` 二分查找实现，`js/pinyin.js` 只有 3KB，不联网、不打包大字典。
- **搜索引擎兜底**：下拉最后一行固定为「用百度搜索『关键词』」，本地没命中也能一键往外搜。
- **搜索结果是一层「视图」**：搜索态下换图标、删卡、拖拽、改设置都只在命中结果里重绘，不会悄悄退回全量；`Esc` 或清空输入框退出搜索，「当前」统计始终跟随当前显示数量。
- **引擎切换**：百度 / 谷歌 / 必应 / 微信 / 头条 / 360 六个网页搜索。

### 外观与主题

- **可调项**：每行列数（8–16，按容器实际宽度换算，任意分辨率都生效）、卡片字号（1.0–2.0rem）、卡片透明度（30–90%）、奇偶行配色、行距（15–25px）、列距（10–15px）。
- **主题两档**：深色（默认）/ 亮色。亮色档有独立的浅色交替底色（`lightOddColor` / `lightEvenColor`），切主题不会把深色那套自选色冲掉。
- **背景图**：jpg / png / gif / webp，上限 2MB，可一键恢复默认星空。
- **中英双语**：zh / en 各 230 条文案，跟随浏览器语言；`index.html?lang=en` 可显式指定。

### 多选与撤销

- **多选操作条**：进入多选后选中卡片，底部浮出操作条——「打开（后台）」「移到文件夹」「删除」「取消选择」。
- **删除撤销**：单个或批量删除后右上角出现「撤销」，**6 秒内**点一下即可原样恢复（含图标映射与所在目录）。

### 快捷键（浏览器级）

| 快捷键 | 作用 |
| :--- | :--- |
| `Ctrl+Shift+K` / `⌘⇧K` | 聚焦搜索框（当前页不是导航页时先打开导航页） |
| `Ctrl+Shift+L` / `⌘⇧L` | 新建卡片 |
| `Ctrl+Shift+X` / `⌘⇧X` | 进出多选模式 |

在 `chrome://extensions/shortcuts` 可自行改键。快捷键由 `js/background.js`（service worker）接收，通过 `chrome.tabs.sendMessage` 转给当前导航页；当前页不是导航页时改开一个新标签页并带 `?cmd=` 参数落地执行。

### 数据与备份

- **本地导入导出**：JSON 导出备份；导入二次确认 + 5MB 上限 + 导入前自动快照，设置里可一键「撤销」。
- **导入即清洗**：URL 只允许 `http` / `https`，空地址与 `javascript:`、`data:`、`file:` 一律剔除；`parentId` 指向不存在的文件夹会被丢回根目录；文件夹父子互指成环会被切断；清洗了多少条、为什么丢，恢复后如实报数。
- **备份带版本号**：导出载荷顶层带 `schemaVersion`，恢复时按 0 / 1 / 2 三代迁移，老备份照样能读。
- **坚果云 WebDAV**：手动备份 / 恢复，凭据按 UTF-8 编码；手动备份与每日自动备份分文件存放。**只支持坚果云**（服务器地址写死为 `dav.jianguoyun.com/dav/`，Nextcloud / 群晖等其它服务填进来会 401/404）。请求默认 20 秒超时，备份包超过 1MB 时放宽到 60 秒。
- **自动备份失败退避**：每天最多成功一次；失败后进入 6 小时冷却，不随新标签页反复重试，连续失败 3 次以上只留 debug 日志，避免控制台被刷满。
- **历史版本**：每次备份额外向 `Lingdong/versions/` 归档一份 `lingdong_nav_YYYYMMDD-HHmmss.json`，云端只保留最近 5 份（自动清理最旧的）；点「历史版本」列出远端快照，选任意一份即可恢复。
- **数据损坏保护**：`bookList` 解析失败时先把原文另存为 `bookList_corrupt_<时间戳>` 再空列表启动，绝不用示例数据覆盖真实数据。
- **多标签页同步**：监听 `chrome.storage.onChanged`，另一个标签页改了数据或设置，本页立即跟进，不会互相覆盖。

### 工具栏与无障碍

- **工具栏弹窗**：点扩展图标查看总卡片 / 书签 / 文件夹统计，一键打开导航页或设置。
- **统计浮窗**：右下角悬停查看各维度数量与当前目录。
- **键盘可用**：卡片可 Tab 聚焦、Enter 打开、Shift+F10 出右键菜单；弹窗内焦点陷阱、关闭后焦点归位。
- **搜索框 combobox 语义**：`role="combobox"` + `aria-expanded` / `aria-controls` / `aria-autocomplete="list"` / `aria-haspopup="listbox"`；下拉 `role="listbox"`、每行 `role="option"`；`↑`/`↓` 移动高亮并同步 `aria-activedescendant`，`Enter` 执行高亮项，`Esc` 收起。
- **Toast 播报**：容器 `role="status"` + `aria-live="polite"`，错误提示单独升级为 `role="alert"` + `aria-live="assertive"`。

---

## 🏗️ 目录结构

按 Chrome 官方示例的标准扩展布局：清单与两个入口页面在根目录，其余按类型分目录，不额外嵌套 `src/`、`vendor/`、`assets/`。

```text
Csc-Nav/                      ← 加载扩展时选这一层（manifest.json 在根）
├── manifest.json             MV3 清单：接管新标签页 + 工具栏弹窗 + 三条快捷键
├── index.html                新标签页主界面
├── popup.html                工具栏弹窗
├── css/
│   ├── style.css             卡片网格、设置面板、Toast、弹窗
│   └── all.min.css           Font Awesome 6.4.0 图标字体样式
├── js/
│   ├── main.js               卡片、目录、搜索、设置、图标、WebDAV、镜像
│   ├── sanitize.js           导入/恢复的数据清洗与备份版本迁移（纯函数，可单测）
│   ├── background.js         浏览器级快捷键的 service worker
│   ├── lang.js               zh / en 语言包
│   ├── pinyin.js             拼音首字母（AOSP 拼音边界表，离线零依赖）
│   ├── popup.js              工具栏弹窗逻辑
│   └── sortable.min.js       Sortable.js 1.15.0（MIT）
├── fonts/                    Font Awesome 字重（solid / brands）
├── icons/                    16 / 32 / 48 / 128 扩展图标
├── images/bg.webp            默认背景图（WebP，质量 82）
├── _locales/                 扩展名称与描述（zh_CN / en）
├── tools/pack_crx.sh         一键打包 crx + zip
├── tests/
│   ├── harness.js            公共脚手架（createSuite / mountPage）
│   ├── check-static.js       静态一致性
│   ├── p0-data.js            数据清洗与迁移
│   ├── core.js               卡片、目录、搜索主流程
│   ├── popup-mirror.js       工具栏弹窗与镜像回填
│   ├── backdrop.js           遮罩点击判定
│   ├── modal-mode.js         添加弹窗校验时机
│   ├── fixes.js              可靠性修复回归
│   ├── icons.js              图标两档与图标库
│   ├── p0.js                 打开方式、菜单、撤销、多选、快捷键
│   ├── p1p2.js               搜索排序、a11y、主题、WebDAV 版本
│   ├── e2e-smoke.js          真 Chromium 冒烟（11 项）
│   └── MANUAL-CHECK.md       手动装包核对清单
├── eslint.config.js          ESLint 平面配置
└── .github/workflows/
    └── build-crx.yml         校验 / 测试 / 打包 / Release
```

`tools/`、`tests/`、`.github/`、`eslint.config.js`、`package*.json`、`README.md` 都不会进 crx 包。

---

## 🛠️ 技术栈

| 模块 | 方案 |
| :--- | :--- |
| 平台 | Chrome / Edge 等 Chromium 内核，`manifest_version: 3`；`favicon` 权限要求 **Chrome 104+**，建议用当前稳定版 |
| 语言 | 原生 JavaScript（ES2020，无打包、无转译）+ 原生 CSS |
| 入口 | `chrome_url_overrides.newtab` → `index.html`；`action.default_popup` → `popup.html` |
| 快捷键 | `commands` 三条 + `background.js`（service worker）转发；`chrome.tabs` API 控制前后台与窗口 |
| 本地存储 | `localStorage` 主存 + `chrome.storage.local` 镜像（`bookList` / `nav_settings` / 背景设置 / `icon_map` / `manual_icon_map`）；WebDAV 凭据、搜索历史、自动备份日期仅存 `localStorage` |
| 网络 | 仅 `https://dav.jianguoyun.com/*`（WebDAV 备份），`fetch` + `AbortController` 20s 超时 |
| 图标 | 站点图标走 `_favicon`（本机 Chrome 图标缓存，不联网）；回退与手选用 Font Awesome 6.4.0 本地字体 |
| 拖拽 | Sortable.js 1.15.0（MIT，本地引用）；卡片顺序由拖拽决定，不做自动排序 |
| 拼音 | `js/pinyin.js`：拼音边界表取自 AOSP HanziToPinyin（Apache-2.0），经 tiny-pinyin v1.3.2（MIT）整理；运行时只做 `Intl.Collator('zh-CN')` 二分，不加载整本字典 |
| 主题 | `data-theme` + CSS 变量两档（深 / 亮） |
| 无障碍 | 搜索框 combobox 语义 + 方向键导航，Toast `aria-live`，弹窗焦点陷阱与焦点归位 |
| 权限 | `storage`、`favicon`、`https://dav.jianguoyun.com/*`（无 `tabs`、无 `<all_urls>`、无书签权限） |
| 签名 | `key.pem`（gitignore，CI 走 `CRX_KEY` secret），扩展 ID `bdlacgfldlahjkhfnjjgmeaokmaaabkl` |
| CI | `build-crx.yml`：`npm ci` → `npm run lint` → `npm test` → 打包 crx + zip → tag 触发 Release（资产只有 crx 与 zip，SHA-256 与扩展 ID 写在 Release 正文） |

---

## 🚀 构建与运行

### 本地加载（日常自用）

```bash
# 1) 下载 CscNav_vx.y.z_release.zip 解压，或克隆仓库
git clone https://github.com/chshch1/Csc-Nav.git

# 2) 打开 chrome://extensions/ → 开启「开发者模式」
# 3) 点「加载已解压的扩展程序」→ 选择含 manifest.json 的这一层目录
# 4) 新开标签页即为导航页；点工具栏图标打开概览弹窗
```

同一个浏览器只能有一个扩展接管新标签页，如已装其他新标签页扩展请先停用。

### 打包 crx + zip

```bash
./tools/pack_crx.sh          # → dist/CscNav_v<manifest 版本>_release.crx + 同名 .zip + extension-id.txt
```

- 只把运行必需文件拷进临时目录再交给 Chrome 的 `--pack-extension`，仓库产物与密钥不进包；
- `key.pem` 首次运行自动生成并留在仓库根目录；换成别的 key 等于变成另一个扩展，旧数据不会跟着走；
- 改完自动重打包（需 `inotify-tools`）：

```bash
while inotifywait -qr -e modify,create,delete,move --exclude '(dist|\.git)' .; do ./tools/pack_crx.sh; done
```

### 测试

```bash
npm ci           # 严格按 package-lock.json 装依赖（只有 jsdom 与 eslint，不是运行时依赖）
npm run lint     # ESLint：未定义变量、重复声明、不可达代码、写了没用的变量
npm test         # 318 项断言，无需浏览器
npm run verify   # lint + test 一起跑
```

| 脚本 | 覆盖内容 |
| :--- | :--- |
| `tests/harness.js` | 公共脚手架：`createSuite()` 统一计数 / 失败退出 / 汇总，`mountPage()` 起 jsdom + `chrome` 桩 + 种子数据 |
| `tests/r3-manual-icon.js` | 自动分配避开手动选走的图标、自动分配互不重复、手动卡保留池内回退图标 |
| `tests/r2-fixes.js` | 损坏原文可重复另存并按份数清理、写成功复位损坏标记、自动备份失败冷却与计数、坚果云提示文案 |
| `tests/check-static.js` | 版本号单一来源、中英文案键对齐无冗余无缺失、页面脚本文件都存在、`sanitize.js` 先于 `main.js`、亮色档选择器覆盖、图标库不限高与按钮居中、WebDAV 行不换行、`popup.html` 无硬编码版本号、设置面板内容区独立滚动、`popup` 复用同一份语言包、`manifest` 最低 Chrome 版本、图标池类名在裁剪后的 FA 子集里齐全、默认背景统一 WebP |
| `tests/p0-data.js` | `sanitizeItems` 的 URL 白名单、文件夹父子防环（互指、自指、孤儿父级）、重复 id、`schemaVersion` 载荷与 0/1/2 三代迁移 |
| `tests/core.js` | 卡片增删改查、文件夹导航、右键菜单、拖拽、落盘 |
| `tests/popup-mirror.js` | 工具栏弹窗统计、`chrome.storage.local` 镜像回填 |
| `tests/backdrop.js` | 遮罩点击判定（弹窗内拖选文字不误关） |
| `tests/modal-mode.js` | 添加弹窗校验时机、文件夹只能从「目录」进入 |
| `tests/fixes.js` | 保存失败提示、数据损坏备份、导入撤回、键盘可达、多标签页同步 |
| `tests/icons.js` | 图标两档渲染、favicon 加载失败回退、默认地球图识别、空白图回退、手动覆盖层读写、图标库「在用」高亮与点击接管、全部恢复、同 origin 站点图标去重 |
| `tests/p0.js` | 打开方式（左键 / Ctrl / 中键 / Shift）、右键菜单项裁剪、删除撤销、多选操作条、快捷键命令链路 |
| `tests/r1-fixes.js` | 搜索态统计与重绘跟随关键词、ESC 退出搜索、动态弹窗 ESC 关闭、镜像逐键回填（书签在而设置/图标映射被清）、裸域名补 `https://`、异常 scheme 拒绝 |
| `tests/p1p2.js` | 搜索前缀优先 / 拼音首字母 / 百度兜底、combobox 语义与键盘导航、Toast aria-live、主题两档、WebDAV 版本归档与历史版本恢复、文件夹「打开全部」 |

jsdom 覆盖不到的部分（真扩展上下文、`_favicon`、Sortable 拖拽、popup 统计、`storage` 镜像）用真 Chromium 跑一轮冒烟：

```bash
NODE_PATH=<playwright 全局目录> node tests/e2e-smoke.js
# 11 项：扩展加载、首页渲染、搜索过滤、拖拽落盘、镜像写入、设置面板、popup 统计、无 JS 报错
# 截图落在 $SHOT_DIR（默认 /tmp/csc-nav-e2e）
```

手动装包核对的清单在 [`tests/MANUAL-CHECK.md`](tests/MANUAL-CHECK.md)。

### 发版

版本号以 `manifest.json` 为唯一权威来源，`package.json`、`package-lock.json`（两处）与 `main.js` 的兜底常量必须同步，`npm test` 会校验；CI 还会校验 tag 与 manifest 版本一致。

```bash
# 1) 改版本号（四处）→ commit → push
git commit -am "chore: bump to v0.1.1" && git push origin main

# 2) 打 tag 并推送，CI 校验通过后自动打包并发 Release
git tag -a v0.1.1 -m "v0.1.1" && git push origin v0.1.1

# 3) 本地核对 CI 产物
gh run watch <run-id> -R chshch1/Csc-Nav --exit-status
gh release view v0.1.1 -R chshch1/Csc-Nav
```

> 从 Chrome 137 起官方 Chrome 只能从应用商店装扩展，双击 `.crx` 会被拒绝。crx 适合企业策略下发（`ExtensionInstallForcelist`）、Chrome for Testing 或归档留存；日常自用仍用「加载已解压」。

---

## 🔒 数据与隐私

- 书签、设置、语言、背景图、两层图标映射存在扩展的 `localStorage`，并镜像一份到 `chrome.storage.local`，清缓存后可自动回填；WebDAV 账号与应用密码、搜索历史、自动备份日期只存 `localStorage`，不参与镜像。
- WebDAV 用户名与应用密码以明文存于 `localStorage`，只用于直连 `dav.jianguoyun.com`，不经过任何第三方服务器。
- `favicon` 权限只用于读取本机 Chrome 的图标缓存（`_favicon` 接口），不联网、不上传，也不读取书签。
- 没有任何埋点、统计、远程配置或账号体系；断网也能完整使用。

---

## 🔗 关联仓库

- [TV-Store](https://github.com/chshch1/TV-Store)：Android TV 侧载工具，批量安装 / 更新检测。
- [TV-Launcher](https://github.com/chshch1/TV-Launcher)：同作者的 Android TV 桌面。
- [Csc-Bus](https://github.com/chshch1/Csc-Bus)：同作者的 Android 实时公交应用。
- [Csc-TV](https://github.com/chshch1/Csc-TV)：IPTV 播放列表、EPG 节目单与频道台标仓库。

---

## ⚠️ 免责声明

本扩展为个人自用工具，与任何网站、服务商无关联。书签数据只存在本机浏览器存储里，升级、换机或清理浏览器数据前请自行导出备份；因误删、清缓存、扩展冲突等造成的数据丢失，作者不承担责任。书签内容与 WebDAV 凭据均由使用者自行维护并承担风险。

## 📄 许可证

仅供个人自用，未附带开源许可证。原始「灵动导航 2.3.0」版权归其作者 chshch 所有；第三方组件遵循各自许可（Font Awesome：CC BY 4.0 / SIL OFL / MIT，Sortable.js：MIT）。
