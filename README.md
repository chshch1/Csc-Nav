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
    <img src="https://img.shields.io/badge/Tests-229%20passed-3DDC84?style=flat&logo=mocha&logoColor=white" alt="Tests" />
  </a>
</p>

</div>

---

## 📖 项目简介

**灵动导航（Csc-Nav）** 是一个把「新标签页」变成个人书签墙的 Chrome 扩展：卡片式排布常用网址，文件夹归类，拖拽调序，本地搜索直达，外观可调，数据可备份。纯前端、无后端、零埋点，所有内容只留在本机浏览器里。

- **原生 JS + CSS**，零框架、零构建、零运行时依赖；`manifest_version: 3`，`chrome_url_overrides.newtab` 直接接管新标签页。
- **不依赖网络**：图标字体、默认背景图全部本地打包，离线打开一样完整；只有用户主动点备份时才连坚果云。
- **本地存储双写**：`localStorage` 为主，`chrome.storage.local` 异步镜像一份，清缓存或换配置后可自动回填。镜像范围是 `bookList` / `nav_settings` / 背景设置 / `icon_map` / `manual_icon_map` 五项；**WebDAV 账号与独立密码、搜索历史、自动备份日期只在 `localStorage`，不进镜像**（凭据不外扩，代价是清缓存后需要重填一次）。
- **可回归**：229 项断言（19 项静态检查 + 210 项 jsdom）+ 真实 Chromium 加载验证，CI 在打包前必跑。

> 本项目基于「灵动导航 2.3.0」（作者 chshch）修改完善，代码重写与清理后从 **0.1.0** 重新起版。

---

## ✨ 功能

### 卡片与目录

- **双类型卡片**：书签卡显示名称 + 域名，文件夹卡显示子项数量；图标见下节「卡片图标」，删卡时图标回收复用。
- **增 / 改 / 删**：弹窗录入，逐字段校验（红绿提示、Enter 提交）；删除两步确认，删除文件夹级联删除其下全部内容。
- **文件夹导航**：点卡片进入、`Backspace` 返回上级、顶部按钮自动变「主页」；单层目录，不做无限嵌套。
- **拖拽排序**：拖动调整位置与跨目录顺序；拖到文件夹卡片上停留 0.8 秒弹确认后移入。
- **打开方式**：左键 = 新前台标签；`Ctrl`/`Cmd` + 左键、中键 = 后台标签；`Shift` + 左键 = 新窗口；右键菜单里也有同样三项。
- **右键菜单**：打开 / 后台打开 / 新窗口打开、在此新建、复制链接、选择图标、修改、删除、移入 / 移出文件夹。
- **文件夹「打开全部」**：右键文件夹或在文件夹内空白处右键 →「打开全部（后台标签）」，把该层书签一次性开进后台标签页（只开一层，不递归、不含子文件夹）。

### 卡片图标

两档随时切换，设置面板里一键生效，右键单张卡片可单独指定：

- **自动（默认）**：读取 Chrome 本机图标缓存里的真实站点图标；取不到、加载失败、或是 Chrome 统一返回的那张灰色默认地球图时，回退到按名称哈希分配的内置 FontAwesome 图标，不会让一排卡片长得一模一样。
- **手选**：只用手动指定的图标 + 内置图标池，不请求站点图标，风格统一。
- **手动覆盖层**：右键卡片 →「选择图标」，可从内置图标库里挑一个，或改用该站点自己的图标，也可「恢复自动」。手动指定的图标在两档里都优先。
- **同站点只留一张站点图标**：Chrome 的图标缓存按 origin（协议 + 主机 + 端口）存，同一 origin 的卡片拿到的必然是同一张图，一排十来张卡会长得一模一样（同一个 NAS 下的多个应用最典型）。现在同一 origin 只有排在最前的那张用站点图标，其余改用各自的内置图标，图标带悬停说明；端口不同视为不同应用，各自的图标保留。手动指定「使用站点图标」的卡片不参与去重
- **图标库去重**：已经被别的卡片手选走的图标不再出现在选择器里（选中卡片自己那个例外，留着是为了看得见「我现在用的是哪个」），并在顶部提示被藏起了几个、悬停可看归属；对应卡片「恢复自动」或删除后，图标自动回到库里。只统计手动层，自动分配是哈希算的、数量多，算进去会把库清空。
- 文件夹图标固定为黄色文件夹，不受档位影响。
- 站点图标先隐形、确认不是默认地球图后再显示，避免一批灰地球闪一下；换掉之后还会后台复查一次，真图标抓到了自动换回来。

> 手动指定单独存于 `manual_icon_map`，与历史自动分配的 `icon_map` 分开，避免把旧图标误判成「手动指定」而导致站点图标永远出不来。

### 搜索与外观

- **本地搜索优先**：名称 / URL / 域名模糊匹配，200ms 防抖，下拉建议最多 5 条（卡片 + 历史），命中高亮。
- **命中排序**：完全同名 → 名称前缀 → 拼音首字母前缀 → 名称包含 → 拼音首字母包含 → 域名 / URL 包含，逐级兜底，前缀命中永远排最前。
- **拼音首字母**：中文名可只输首字母，`hxgy` 就能搜到「化学工业」。用 AOSP HanziToPinyin 的 411 个拼音边界表 + `Intl.Collator('zh-CN')` 二分查找实现，`js/pinyin.js` 只有 3KB，不联网、不打包大字典。
- **搜索引擎兜底**：下拉最后一行固定为「用百度搜索『关键词』」，本地没命中也能一键往外搜。
- **引擎切换**：点搜索按钮旁的图标可切到百度 / 谷歌 / 必应 / 微信 / 头条 / 360 网页搜索。
- **外观可调**：每行列数（8–16，按容器实际宽度计算，任意分辨率都生效）、卡片字号、奇偶行配色、透明度、行列间距。
- **主题两档**：深色（默认）/ 亮色。亮色档有独立的浅色卡片交替底色（`lightOddColor` / `lightEvenColor`），切换主题不会把深色那套自选色冲掉。设置面板里「界面主题」与「卡片图标」并排放在同一行，两项都不用滚屏。
- **背景图**：支持 jpg / png / gif / webp，上限 2MB，可一键恢复默认星空。
- **中英双语**：zh / en 各 213 条文案，跟随浏览器语言，`index.html?lang=en` 可显式指定。

### 多选与撤销

- **批量操作条**：进入多选后选中卡片，底部浮出操作条，可「全部打开（后台）」「移到文件夹」「删除」「取消选择」。
- **删除撤销**：单个或批量删除后右上角出现「撤销」，10 秒内点一下即可原样恢复（含图标映射与所在目录）。
- **在此新建**：右键文件夹卡片直接往里建卡片，右键书签则在当前目录建，建完给出「已添加到「某文件夹」」提示。

### 快捷键（浏览器级）

| 快捷键 | 作用 |
| :--- | :--- |
| `Ctrl+Shift+K` / `⌘⇧K` | 聚焦搜索框（当前页不是导航页时先打开导航页） |
| `Ctrl+Shift+L` / `⌘⇧L` | 新建卡片 |
| `Ctrl+Shift+X` / `⌘⇧X` | 进出多选模式（已选内容时再按一次进入删除确认） |

在 `chrome://extensions/shortcuts` 可自行改键。快捷键由 `js/background.js` 这个 service worker 接收，通过 `chrome.tabs.sendMessage` 转给当前导航页；当前页不是导航页时改开一个新标签页并带 `?cmd=` 参数落地执行。

### 数据与备份

- **本地导入导出**：JSON 导出备份；导入二次确认 + 5MB 上限 + 导入前自动快照，设置里可一键「撤销」。
- **坚果云 WebDAV**：手动备份 / 恢复，凭据按 UTF-8 编码、请求带 20 秒超时；手动备份与每日自动备份分文件存放，恢复时先手动后自动。
- **历史版本**：每次备份额外向 `Lingdong/versions/` 归档一份 `lingdong_nav_YYYYMMDD-HHmmss.json`，云端只保留最近 5 份（自动清理最旧的）；设置里点「历史版本」列出远端快照，选任意一份即可恢复，不必只依赖最新那次。
- **数据损坏保护**：`bookList` 解析失败时先把原文另存为 `bookList_corrupt_<时间戳>` 再空列表启动，绝不用示例数据覆盖真实数据。
- **多标签页同步**：监听 `chrome.storage.onChanged`，另一个标签页改了数据，本页立即刷新，不会互相覆盖。

### 工具栏与无障碍

- **工具栏弹窗**：点扩展图标查看总卡片 / 书签 / 文件夹统计，一键打开导航页或设置。
- **统计浮窗**：右下角悬停查看各维度数量与当前目录。
- **键盘可用**：卡片可 Tab 聚焦、Enter 打开、Shift+F10 出右键菜单；弹窗内焦点陷阱、Esc 关闭、关闭后焦点归位。
- **搜索框 combobox 语义**：`role="combobox"` + `aria-expanded` / `aria-controls` / `aria-autocomplete="list"` / `aria-haspopup="listbox"`，下拉为 `role="listbox"`、每行 `role="option"`；`↑`/`↓` 移动高亮并同步 `aria-activedescendant`，`Enter` 执行高亮项，`Esc` 收起。
- **Toast 播报**：容器 `role="status"` + `aria-live="polite"`，错误提示单独升级为 `role="alert"` + `aria-live="assertive"`。

---

## 🏗️ 目录结构

按 Chrome 官方示例的标准扩展布局：清单与两个入口页面在根目录，其余按类型分目录，不额外嵌套 `src/`、`vendor/`、`assets/`。

```text
Csc-Nav/                      ← 加载扩展时选这一层（manifest.json 在根）
├── manifest.json             MV3 清单：接管新标签页 + 工具栏弹窗
├── index.html                新标签页主界面
├── popup.html                工具栏弹窗
├── css/
│   ├── style.css             卡片网格、设置面板、Toast
│   └── all.min.css           Font Awesome 6.4.0 图标字体样式
├── js/
│   ├── main.js               卡片、目录、搜索、设置、WebDAV、镜像
│   ├── sanitize.js           导入/恢复的数据清洗与备份版本迁移（纯函数，可单测）
│   ├── background.js         浏览器级快捷键的 service worker
│   ├── lang.js               zh / en 语言包
│   ├── pinyin.js             拼音首字母（AOSP 拼音边界表，离线零依赖）
│   ├── popup.js              工具栏弹窗逻辑
│   └── sortable.min.js       Sortable.js 1.15.0（MIT）
├── fonts/                    Font Awesome 字重（solid / brands）
├── icons/                    16 / 32 / 48 / 128 扩展图标
├── images/bg.jpg             默认背景图
├── _locales/                 扩展名称与描述（zh_CN / en）
├── tools/pack_crx.sh         一键打包 crx + zip
├── tests/                    jsdom 回归 + 静态检查 + 真机 E2E（10 个套件 + harness）
└── .github/workflows/
    └── build-crx.yml         测试 / 打包 / Release
```

`tools/`、`tests/`、`.github/`、`package*.json`、`README.md` 都不会进 crx 包。

---

## 🛠️ 技术栈

| 模块 | 方案 |
| :--- | :--- |
| 平台 | Chrome / Edge 等 Chromium 内核，`manifest_version: 3`（需 Chrome 88+） |
| 语言 | 原生 JavaScript（ES2020，无打包、无转译）+ 原生 CSS |
| 入口 | `chrome_url_overrides.newtab` → `index.html`；`action.default_popup` → `popup.html` |
| 快捷键 | `commands` 三条 + `background.js`（service worker）转发；`chrome.tabs` API 控制前后台与窗口 |
| 本地存储 | `localStorage` 主存 + `chrome.storage.local` 镜像（`bookList` / `nav_settings` / 背景设置 / `icon_map` / `manual_icon_map`）；WebDAV 凭据、搜索历史、自动备份日期仅存 `localStorage` |
| 网络 | 仅 `https://dav.jianguoyun.com/*`（WebDAV 备份），`fetch` + `AbortController` 20s 超时 |
| 图标 | 站点图标走 `_favicon`（本机 Chrome 图标缓存，不联网）；回退与手选用 Font Awesome 6.4.0 本地字体 |
| 拖拽 | Sortable.js 1.15.0（MIT，本地引用）；非手动排序档自动 `disabled` |
| 拼音 | `js/pinyin.js`：拼音边界表取自 AOSP HanziToPinyin（Apache-2.0），经 tiny-pinyin v1.3.2（MIT）整理；运行时只做 `Intl.Collator('zh-CN')` 二分，不加载整本字典 |
| 主题 | `data-theme` + CSS 变量，`auto` 档监听 `prefers-color-scheme` 实时切换；卡片顺序始终是存储顺序（拖拽决定），不做自动排序 |
| 无障碍 | 搜索框 combobox 语义 + 方向键导航，Toast `aria-live`，弹窗焦点陷阱与焦点归位 |
| 权限 | `storage`、`favicon`、`https://dav.jianguoyun.com/*`（无 `tabs`、无 `<all_urls>`、无书签权限） |
| 签名 | `key.pem`（gitignore，CI 走 `CRX_KEY` secret），扩展 ID `bdlacgfldlahjkhfnjjgmeaokmaaabkl` |
| CI | `build-crx.yml`：`npm test` → 打包 crx + zip → tag 触发 Release |

---

## 🚀 构建与运行

### 本地加载（日常自用）

```bash
# 1) 下载 Csc-Nav-x.y.z.zip 解压，或克隆仓库
git clone https://github.com/chshch1/Csc-Nav.git

# 2) chrome://extensions/ → 开启「开发者模式」
# 3) 「加载已解压的扩展程序」→ 选择含 manifest.json 的这一层目录
# 4) 新开标签页即为导航页；点工具栏图标打开概览弹窗
```

同一个浏览器只能有一个扩展接管新标签页，如已装其他新标签页扩展请先停用。

### 打包 crx + zip

```bash
./tools/pack_crx.sh          # → dist/Csc-Nav-<manifest 版本>.crx + 同名 .zip
```

- 只把运行必需文件拷进临时目录再交给 Chrome 的 `--pack-extension`，仓库产物与密钥不进包
- `key.pem` 首次运行自动生成并留在仓库根目录；换成别的 key 等于变成另一个扩展，旧数据不会跟着走
- 改完自动重打包（需 `inotify-tools`）：

```bash
while inotifywait -qr -e modify,create,delete,move --exclude '(dist|\.git)' .; do ./tools/pack_crx.sh; done
```

### 测试

```bash
npm ci           # 严格按 package-lock.json 装依赖（只装 jsdom 与 eslint，不是运行时依赖）
npm run lint     # ESLint：未定义变量、重复声明、不可达代码、写了没用的变量
npm test         # 267 项断言，无需浏览器
npm run verify   # lint + test 一起跑
```

| 脚本 | 覆盖内容 |
| :--- | :--- |
| `tests/harness.js` | 公共脚手架：`createSuite()` 统一计数 / 失败退出 / 汇总，`bootPage()` 起 jsdom + `chrome` 桩 |
| `tests/check-static.js` | 版本号单一来源、中英文案键对齐无冗余无缺失、页面脚本文件都存在、`sanitize.js` 先于 `main.js`、亮色档选择器覆盖、图标库不限高与按钮居中、WebDAV 行不换行 |
| `tests/p0-data.js` | `sanitizeItems` 的 URL 白名单（`javascript:` / `data:` / `file:` / 空串一律剔除并计数）、文件夹父子防环（互指、自指、孤儿父级）、重复 id、`schemaVersion` 载荷与 0/1/2 三代迁移 |
| `tests/core.js` | 卡片增删改查、文件夹导航、右键菜单、拖拽、落盘 |
| `tests/popup-mirror.js` | 工具栏弹窗统计、`chrome.storage.local` 镜像回填 |
| `tests/backdrop.js` | 遮罩点击判定（弹窗内拖选文字不误关） |
| `tests/modal-mode.js` | 添加弹窗校验时机、文件夹只能从「目录」进入 |
| `tests/fixes.js` | 保存失败提示、数据损坏备份、导入撤回、键盘可达、多标签页同步 |
| `tests/icons.js` | 图标两档渲染、favicon 加载失败回退、默认地球图识别、空白图回退、手动覆盖层读写、图标库「在用」高亮与点击接管、`全部恢复`、同 origin 站点图标去重 |
| `tests/p0.js` | 打开方式（左键 / Ctrl / 中键 / Shift）、右键菜单项裁剪、删除撤销、批量操作条、快捷键命令链路 |
| `tests/p1p2.js` | 搜索前缀优先 / 拼音首字母 / 百度兜底、combobox 语义与键盘导航、Toast aria-live、主题两档、WebDAV 版本归档与历史版本恢复、文件夹「打开全部」 |

jsdom 覆盖不到的部分（真扩展上下文、`_favicon`、Sortable 拖拽、popup 统计、`storage` 镜像）用真 Chromium 跑一轮冒烟：

```bash
NODE_PATH=<playwright 全局目录> node tests/e2e-smoke.js
# 11 项：扩展加载、首页渲染、搜索过滤、拖拽落盘、镜像写入、设置面板、popup 统计、无 JS 报错
# 截图落在 $SHOT_DIR（默认 /tmp/csc-nav-e2e）
```

手动装包核对的清单在 [`tests/MANUAL-CHECK.md`](tests/MANUAL-CHECK.md)。

### 发版

版本号只有 `manifest.json` 一个权威来源，`package.json` 与 `main.js` 兜底常量必须同步（`npm test` 会校验）。

```bash
git commit -am "chore: bump to v0.1.1" && git push origin main
git tag -a v0.1.1 -m "v0.1.1" && git push origin v0.1.1   # CI 校验版本一致后打包并发 Release
```

> 从 Chrome 137 起官方 Chrome 只能从应用商店装扩展，双击 `.crx` 会被拒绝。crx 适合企业策略下发（`ExtensionInstallForcelist`）、Chrome for Testing 或归档留存；日常自用仍用「加载已解压」。

---

## 🔒 数据与隐私

- 书签、设置、语言、背景图、两层图标映射存在扩展的 `localStorage`，并镜像一份到 `chrome.storage.local`，清缓存后可自动回填；WebDAV 账号密码、搜索历史、自动备份日期只存 `localStorage`，不参与镜像
- WebDAV 用户名与应用密码以明文存于 `localStorage`，只用于直连 `dav.jianguoyun.com`，不经过任何第三方服务器
- `favicon` 权限只用于读取本机 Chrome 的图标缓存（`_favicon` 接口），不联网、不上传，也不读取书签
- 没有任何埋点、统计、远程配置或账号体系；断网也能完整使用

---

## 🔗 关联仓库

- [TV-Store](https://github.com/chshch1/TV-Store)：Android TV 侧载工具，批量安装 / 更新检测。
- [TV-Launcher](https://github.com/chshch1/TV-Launcher)：同作者的 Android TV 桌面。
- [Csc-Bus](https://github.com/chshch1/Csc-Bus)：同作者的 Android 实时公交应用。
- [Csc-TV](https://github.com/chshch1/Csc-TV)：IPTV 播放列表、EPG 节目单与频道台标仓库。

---

## 📝 更新日志

### v0.5.1（2026-12-15）

只做减法和去重，行为不变。

- **`main.js` 净减 92 行**：三处手写 Fisher-Yates 洗牌统一走 `shuffleArray()`；弹窗开关统一为 `openModalById()` / `closeModalById()`（原来 5 处开、9 处关各写一遍 `display` + `activateModal`）
- **表单校验控制器合一**：`addFormAbortController` 与 `editFormAbortController` 合并成一份 `formAbortController`，配 `startFormValidation()` / `stopFormValidation()`，六个散落的 abort 块收成一行
- **设置面板去重**：五个滑块改用 `bindRangeSetting()`，取色器与「恢复默认」共用 `setRowColor()`；`updateSetting()` 去掉从未被用到的显示参数
- **WebDAV 去重**：`downloadFromNutstore()` 直接委托 `downloadFromPath()`（原本两份同构的下载实现，只差目录常量）；`uploadToNutstore()` 的三连 PUT 收成局部 `put()`，重复请求头只写一次
- **导入/恢复收尾统一**：导入、云端恢复、撤销导入三处「清图标 → 存列表 → 回根目录 → 退搜索 → 重绘」合并为 `replaceList()`；顺带修掉云端恢复时 `saveList` 失败不报错的小毛病
- **删冗余调用**：`refreshList()` 内部已经更新目录按钮与统计，`navigateToFolder/Root/Up` 里额外的 `updateFolderButtonText()` 是重复劳动，删掉
- **测试样板去重**：`tests/harness.js` 新增 `mountPage()`（JSDOM + 桩 + 种子 + 按序 eval），七个测试文件各自那份 20 行启动样板全部收敛，测试代码净减约 190 行；`jsdom` 只在 harness 里 require 一次
- **`popup.html` 去掉残留的 `v2.4.0`**：脚本运行时会覆盖，但刷新瞬间会闪出旧版本号；`check-static` 增加一条守护断言
- **测试**：266 → 267 项，`npm run lint` 干净，真机 E2E 11/11

### v0.5.0（2026-12-15）

按「数据可靠性 / 工程化 / 体验细节」三类清单逐项落地，`main.js` 开始拆模块。

- **导入与云端恢复补 URL 白名单**：新增 `SAFE_URL_RE`，导入 JSON / WebDAV 恢复 / 历史版本恢复统一校验 scheme，空网址、`javascript:`、`data:`、`file:` 一律剔除
- **文件夹父子关系防环**：按父链走访问标记，`A→B、B→A` 互指、自指、孤儿 `parentId` 都会被清回根目录，目录导航不会再绕圈
- **清洗结果可见**：导入 / 恢复 / 撤销三处 Toast 追加「新增 X 项，剔除 Y 项（无名称 a / 重复 b / 无效网址 c / 父目录异常 d / 目录成环 e）」，只在真剔除时才多说一句
- **备份带 `schemaVersion`**：载荷顶层加版本号（当前 2），恢复时按 0/1/2 三代结构迁移，裸数组老备份照旧能读
- **镜像覆盖补齐**：`icon_map`、`manual_icon_map` 也进 `chrome.storage.local`，本地存储被清后手动图标不再丢；README 明确「镜像五项，WebDAV 凭据 / 搜索历史 / 自动备份日期不镜像」
- **拆出 `js/sanitize.js`**：数据清洗、备份载荷、版本迁移成为独立的纯函数模块，可脱离浏览器单测；`main.js` 从 4821 行降到约 4790 行
- **ESLint 接入**：`eslint.config.js` 平面配置只报真 bug（`no-undef` / `no-redeclare` / `no-unreachable` / `no-unused-vars` 等），`npm run lint` 首跑就揪出 `main.js` 里两个死函数/死变量
- **测试脚手架 `tests/harness.js`**：10 个套件共用 `createSuite()` 的计数、失败退出与汇总，新增 `tests/p0-data.js`（35 项）专测数据清洗；总数 229 → 266
- **真机 E2E 冒烟**：`tests/e2e-smoke.js` 用 Playwright 起真 Chromium 装扩展，11 项覆盖扩展加载、渲染、搜索、拖拽落盘、镜像写入、设置面板、popup 统计
- **CI**：`npm install` → `npm ci`；`lint` 先于 `test`；补 `pull_request` 触发（PR 只检查、不传产物）；打包后生成 `SHA256SUMS.txt` 与 `extension-id.txt` 随 Release 附上
- **细节**：搜索框与取色器的 `aria-label`、色板标签走 i18n（新增 `data-i18n-aria-label`）；WebDAV 远端文件名走白名单（只认 `lingdong_nav_YYYYMMDD-HHmmss.json` 与两个固定备份名，挡住 `../` 穿越）；域名统一小写并去掉 `www.`；微信搜索改走 `https://www.sogou.com/iweixin?tab=weixin_vertical&query=`
- **清理**：删 `closeMessage`、`downloadVersionFile`、`i18n` 死变量、`lastSanitizeReport` 残留、多余测试计数变量，三处「删旧 style 再插新」合并为 `setDynamicStyle`，两处洗牌合并为 `shuffleArray`，四处 WebDAV 配置检查合并为 `requireWebdavConfig`

### v0.4.14（2026-12-15）

图标库里「别人在用的」不再消失，改成看得见、点得动。

- **不再隐藏**：以前被别的卡片手选的图标会从库里抽走，现在 104 个恒常显示，被占用的那格用琥珀色高亮 + 右上角小圆点标出，悬停写明「XX 正在用这个图标 · 点击释放并给这张卡用」
- **一键释放**：点高亮格 = 原卡片回自动档 + 当前卡片接管这个图标，Toast 明说「已释放「XX」的图标」；不再有「图标凭空少了几个」的困惑
- **新增「全部恢复」**：动作行三个按钮，点一下把整层手动图标（内置图标与 `favicon` 覆盖）全部清回自动，Toast 报个数；没有自定义图标时提示「没有需要恢复的」
- **文案纠错**：原提示「或在右上角改用网站本身的图标」是错的——那个按钮在左上角且已改名为「站点图标」。现为「从下方挑一个内置图标，或点上方「站点图标」用网站本身的图标；琥珀色的是别的卡片在用的，点一下就释放过来」
- **清理**：删掉 `#iconPickUsedNote` 提示条与 `.icon-picker-used` 样式、`iconPickUsedHidden` 文案
- **测试**：`tests/icons.js` 第 12/13 节改写（高亮计数、归属 title、点击释放 + 接管、全部恢复清空），63 → 67 项；总数 225 → 229 全绿

### v0.4.13（2026-12-15）

「关于」弹窗只留版本信息。

- **去掉**底部六行操作说明（目录 / 添加 / 修改 / 排序 / 删除 / 设置）：这些内容在 README 与界面上都能看到，弹窗里挤一大段反而看不清版本号
- **连带清理**：删掉 `.about-meta` 区块、`aboutMeta` 的 i18n 注入、`aboutContent` 中英文案与对应 CSS 规则
- **弹窗现状**：名称 / 版本号 / 作者 / 更新日期 + 关闭按钮
- **测试**：225 项不变，全绿

### v0.4.12（2026-12-15）

图标选择器不再是一小块滚动区，一屏放全。

- **一屏看全 104 个图标**：`.icon-picker-grid` 去掉 `max-height: 46vh` 与 `overflow-y: auto`；面板宽度 640 → 780px，格子从 11 列变 13 列、10 → 8 行。实测 1440×900 与 1366×768 下 `scrollHeight - clientHeight = 0`，弹窗高 661px
- **矮屏兜底**：整块不再内部滚动，屏幕实在放不下时由 `.modal-content`（`max-height: 90vh`）整体滚动，不会出现「滚到底还有一节看不见」的双滚动条
- **按钮文字与对齐**：「使用站点图标」→「站点图标」（英文 `Use site icon` → `Site icon`），两个按钮加 `justify-content: center`，文字居中
- **测试**：`tests/check-static.js` 新增 3 项守护（网格不限高、面板宽度可排 13 列、按钮居中），总数 222 → 225 全绿

### v0.4.11（2026-12-15）

右键菜单只剩真正常用的几项。

- **去掉**「在新窗口打开」：想开新窗口还有 `Shift + 左键`，功能没丢，菜单少一行
- **去掉**「在此新建」：添加卡片统一走工具栏「+ 添加」；已经在某个文件夹里时，新建的卡片自动落在当前文件夹（这条逻辑原本就有，不依赖该菜单项）
- **连带清理**：`openAddModal()` 去掉 `targetFolderId` 参数与模块变量 `addTargetFolderId`、`msgAddedToFolder` 提示分支，中英文案同步删掉 `openInNewWindow` / `addHere` / `msgAddedToFolder`
- **菜单现状**：书签 = 打开 / 在后台标签页打开 / 复制 / 选择图标 / 修改 / 删除 / 移入·移出文件夹；文件夹 = 打开文件夹 / 打开全部（后台标签）/ 选择图标 / 修改 / 删除
- **测试**：`tests/p0.js` 改为断言这两项「已不在菜单里」，并把「右键文件夹 → 在此新建」的场景换成「进文件夹 → 工具栏添加 → 卡片仍落在该文件夹」，222 项全绿

### v0.4.10（2026-12-15）

添加卡片的弹窗里不再有「创建文件夹」开关。

- **改法**：删掉弹窗里的 `#addIsFolder` 复选框与 `#addFolderCheckboxGroup`，标题不再随勾选变化；新建文件夹只保留工具栏「目录」这一条入口（从那里进来时仍自动切到文件夹形态、收起网址栏）
- **连带清理**：`applyAddModalMode(isFolder, locked)` 去掉 `locked` 参数，提交时用网址栏是否可见判断是否文件夹；删除只服务于复选框的 `resetUrlDirty()` 与 `folderNote` 中英文案
- **测试**：`tests/modal-mode.js` 把「勾选/取消切换」的断言换成「弹窗里没有该复选框 / 添加弹窗网址栏始终可见 / 目录入口仍是文件夹形态」，总数 223 → 222 全绿

### v0.4.9（2026-12-15）

同一个站点的一排卡片不再长得一模一样。

- **背景**：这次截图里 `ccgec.xx.kg` 那排「纳思首页 / 网址收藏 / 计划任务」看着像地球标，其实是这个 NAS 自己的站点图标（放大看是白底 + 蓝色 nas 字样）。Chrome 的图标缓存按 **origin（协议 + 主机 + 端口）** 存，同一个 origin 下的卡片拿到的必然是同一张图，所以它们必然同款——不是取图失败
- **改法**：`buildCardIconHtml` 增加 `seenOrigins`，每轮渲染重置；同一 origin 只有排在最前的那张卡用站点图标，其余改用各自的内置图标（内置图标本身按名称哈希去重，彼此不同），图标 `title` 提示「同一站点已有卡片显示站点图标，重复的这张改用内置图标；右键可单独指定」
- **边界**：按 origin 而非 hostname 去重，端口不同算不同应用（`nas.example` 与 `nas.example:5000` 各留各的图）；手动指定「使用站点图标」的卡片不参与去重；文件夹不参与
- **测试**：`tests/icons.js` 新增 8 项（第一张保留 / 后两张换内置 / 内置彼此不同 / 有关联提示 / 不同端口保留 / 其他 origin 不受影响 / 手动 favicon 不被去重），55 → 63 项；总数 215 → 223 全绿

### v0.4.8（2026-12-15）

设置面板「界面主题 / 卡片图标」两段说明压到一行。

- **文案收短**：中文「深色为默认，亮色用浅色面板」「自动优先真实图标，手选只用指定图标」；英文 `Dark by default; Light uses pale panels` / `Auto: real icon first; Manual: picked only`
- **完整说明挪进悬停提示**：原来那段「取不到回退内置图标……右键卡片可单独指定图标」挂在两个分组的标题上（`data-i18n-title="iconModeNoteTip"`），短标签不丢信息
- **实测**：1600×1000 下两栏各 265px，中英文四条说明 `getBoundingClientRect().height` 均为 15px（单行），`scrollWidth - clientWidth = 0`（不溢出）

### v0.4.7（2026-12-15）

图标选择器改成「用过的就收起来」。

- **去重隐藏**：打开选择器时，其他卡片已经手动选走的图标不再列出（104 → 103、102…），避免两张卡撞同一个图标；当前这张卡自己用的那个仍然显示并保持 `active` 高亮，方便确认现状
- **释放即归还**：判断是「打开选择器时实时算」的，所以卡片点「恢复自动」、改成别的图标、或被删除后，图标立刻回到库里，不用手动同步任何状态；已删卡片留下的手动图标孤儿也不会被算成占用
- **占用提示**：顶部出现一条琥珀色提示「已有 N 个图标被其他卡片选用，这里暂时不显示…」，`title` 里列出「图标名 · 占用它的卡片名」
- **只算手动层**：自动分配是按名称哈希算的、每张卡一个，算进占用会把库几乎清空，因此不计入
- **亮色档补齐**：图标选择器此前没有亮色规则，格子是 `rgba(255,255,255,.08)`，白底上几乎看不见边界；现在改成浅蓝灰底 + 浅描边，`active` 用深蓝描边，提示改为深琥珀色
- **测试**：`tests/icons.js` 新增 14 项（去重隐藏、数量递减、提示文案与归属、自己图标仍可见且高亮、恢复自动后归还并复原 104、提示消失、孤儿不算占用），41 → 55 项；总数 201 → 215 全绿

### v0.4.6（2026-12-15）

- **弹窗底部按钮左右不对称**：亮色档只给「取消」加了 `#e2e8f0` 灰块，右侧「确定」还是透明底，看起来像坏掉了。改为深色档同款「透明底 + 中间竖线」，只换字色：取消 `#475569`、确定 `#2563eb`、删除确认 `#dc2626`，竖线改浅灰
- **回归网扩容**：`check-static` 的「亮色档覆盖关键控件」清单加上 `.modal-btn` 与 `.modal-btn.confirm-btn`，共 16 个选择器

### v0.4.5（2026-12-15）

补亮色档漏掉的深色块。

- **百度 / 谷歌那圈深色底**：`.engine-buttons` 容器还是 `rgba(30,42,58,.6)`，里面按钮已经变白了，结果亮色下像套了个黑框——现在容器一起改成浅白玻璃底 + 浅描边
- **顺带补的同批漏点**：添加 / 修改弹窗的 `.input-group input` 与 label、设置里的取色块与「恢复」小圆钮、滑轨底色（`#334155` → 浅灰）、「移入文件夹」的 `#folderSelect` 与其 `option`、右下角统计面板与圆形开关、滚动条轨道 / 滑块
- **回归网**：`tests/check-static.js` 新增一条「亮色档覆盖所有关键控件」检查，列出 14 个必须存在 `html[data-theme="light"] …` 规则的控件，少一个就红，静态检查 15 → 16 项，总数 200 → 201

### v0.4.4（2026-12-15）

数据管理继续收短按钮。

- **文案收短**：「撤回导入」→「撤销」（英文 `Undo`）；按钮的悬浮提示与确认弹窗标题改指向更完整的「撤销导入 / Undo import」，短标签不丢语义
- **提示同步**：导入后的快照提示、撤销成功 / 无快照两条 Toast 一并从「撤回」改成「撤销」，中英成对
- **测试**：`check-static` 新增「撤回导入按钮已收短为撤销」守护（同时禁止「撤回导入」回流），14 → 15 项，总数 199 → 200 全绿

### v0.4.3（2026-12-15）

坚果云 WebDAV 那块继续压缩，把六个控件塞回一行。

- **文案收短**：「测试连接」→「测试」，「历史版本」→「历史」（英文 `Test` / `History`），按钮宽度从 96px 降到 60~62px，两个输入框各让出位置后仍各留 132px
- **一行布局**：`.webdav-config-row` 由 `flex-wrap: wrap` 改为 `nowrap`，输入框 `flex: 1 1 90px; min-width: 0`（可以压缩、不再撑破），按钮 `flex: 0 0 auto`；输入框与按钮统一 `height: 34px`，六个控件基线严格对齐（实测 `top` 全为同一像素）
- **副标题省一行**：「📁 备份目录：Lingdong · 服务器：dav.jianguoyun.com/dav/」去掉重复的 `https://`，从两行压回一行
- **测试**：`tests/check-static.js` 新增 4 条守护（行内 `nowrap`、行内必须 2 输入框 + 4 按钮、「测试连接」「历史版本」不得回流），10 → 14 项，总数 195 → 199 全绿

### v0.4.2（2026-12-15）

按需求继续**做减法**：砍掉两档冗余选项，并把两个相关设置并排。

- **卡片图标只剩两档**：删掉「字母块」档——设置里不再有该按钮，`buildLetterIconHtml` / `getLetterOf` / `getHueOf` 与 `.icon-letter` 样式一并删净，自动档首屏也不再判断要不要预热图标签名（永远预热）
- **界面主题只剩两档**：删掉「跟随系统」——不再挂 `prefers-color-scheme` 监听，`getThemeMode()` / `resolveTheme()` 收敛为 dark | light 二选一
- **老存档静默归位**：`getSettings()` 读到历史值 `iconMode: 'letter'` / `theme: 'auto'` 时分别回落 `auto` / `dark`，不会出现「按钮一个都不亮」的悬浮状态
- **设置面板重排**：`界面主题` 与 `卡片图标` 合成一个 `.settings-row.align-stretch`，两列等宽、主题在左图标在右，原先夹在中间的 `hr` 去掉，说明文字各自贴在自己按钮下方
- **测试**：`tests/icons.js` 里字母块断言改写为「字母块已下线 + 老设置回落自动档」，设置面板由三档断言改为两档；`tests/p1p2.js` 主题断言由 3 档改 2 档并新增 `auto` 回落断言，总数 193 → 195 全绿

### v0.4.1（2026-12-15）

按需求**取消卡片排序功能**，顺序重新只由拖拽决定。

- **移除排序档位**：设置面板里的「卡片排序」（手动 / 最近使用 / 创建时间 / 名称）整块删除，相关的中英文案、`.sort-locked` 样式、`sortItemsByMode` 与按钮高亮逻辑一并清掉，渲染顺序回到「存储顺序 = 拖拽顺序」
- **不再写时间戳**：`createdAt` / `lastUsedAt` 只服务于排序，随功能一起撤销——新建卡片不再打时间戳，打开卡片不再回写本地存储（顺带少了一次每次点击的 `localStorage` 写入）
- **数据兼容**：老数据里已存在的 `createdAt` / `lastUsedAt` 字段不读不删，`sanitizeItems` 也不再特意透传，导入导出不受影响
- **测试**：`tests/p1p2.js` 43 → 39 项，删掉排序档位断言，新增 7 条「排序已移除」守护断言（无排序 UI、渲染顺序等于存储顺序、打开不写 `lastUsedAt`、新建不写 `createdAt`、无 `sort-locked`），总数 197 → 193 全绿

### v0.4.0（2026-12-15）

按改进清单的「P1 高价值中成本 3–6」+「P2 体验打磨 3、4、6」一次性落地 7 项。

- **排序策略（P1-3）**：~~卡片新增 `createdAt` / `lastUsedAt` 时间戳，设置里四档「手动 / 最近使用 / 创建时间 / 名称」，非手动档自动停用拖拽~~ —— 该功能已在 v0.4.1 按需求整体移除
- **搜索升级（P1-4）**：建议改成分级打分——完全同名 → 名称前缀 → 拼音首字母前缀 → 名称包含 → 拼音首字母包含 → 域名包含；新增 `js/pinyin.js`（AOSP HanziToPinyin 411 个拼音边界表 + `Intl.Collator('zh-CN')` 二分，3KB、离线、免打包），`hxgy` 可命中「化学工业」；下拉底部固定一行「用百度搜索『关键词』」
- **WebDAV 版本化（P1-5）**：备份时额外归档到 `Lingdong/versions/lingdong_nav_YYYYMMDD-HHmmss.json`，云端自动只留最近 5 份（PROPFIND 列目录 + DELETE 清最旧）；新增「历史版本」按钮，列出远端快照（时间 + 大小，最新一份带标记），点任意一份即下载并走原有恢复确认流程
- **亮色 / 跟随系统主题（P1-6）**：`theme = dark / light / auto` 三档，`data-theme` + 一套独立的浅色卡片底色，工具栏、搜索框、下拉、弹窗、Toast、右键菜单、批量条同步换色；`auto` 监听 `prefers-color-scheme` 实时切换，深浅两套交替底色分开存（`lightOddColor` / `lightEvenColor`），互不覆盖
- **搜索框 combobox 语义（P2-3）**：`role="combobox"` + `aria-expanded` / `aria-controls` / `aria-autocomplete` / `aria-haspopup`，下拉 `role="listbox"`、每行 `role="option"` 且有 `id`；`↑`/`↓` 移动高亮并写 `aria-activedescendant`，`Enter` 执行高亮项，`Esc` 收起并清零
- **Toast aria-live（P2-4）**：容器 `role="status"` + `aria-live="polite"` + `aria-atomic="false"`；错误提示单独 `role="alert"` + `assertive`
- **文件夹「打开全部」（P2-6）**：文件夹右键菜单与文件夹内空白处右键都可「打开全部（后台标签）」，只开该层书签、不递归，空目录给出提示
- **测试**：新增 `tests/p1p2.js` 43 项断言，总数 154 → 197 全绿

### v0.3.0（2026-12-15）

按「P0 高价值低成本」清单一次性补齐五个能力。

- **浏览器级快捷键**：新增 `commands` 三条（`Ctrl+Shift+K` 聚焦搜索、`Ctrl+Shift+L` 新建卡片、`Ctrl+Shift+X` 多选）+ `js/background.js` service worker 转发；当前页不是导航页时自动开标签页并带 `?cmd=` 落地执行。实测三条快捷键均注册成功（`chrome.commands.getAll()` 可见）
- **删除撤销**：删除前存一份快照（数据 + 图标映射 + 手动图标 + 所在目录），Toast 右上角给「撤销」按钮，10 秒内可原样恢复；新增卡片级与批量删除两条路径都覆盖
- **打开方式**：`chrome.tabs` / `chrome.windows` 取代一刀切的 `window.open`——左键新前台标签、`Ctrl`/`Cmd` + 左键与中键后台标签、`Shift` + 左键新窗口，右键菜单同样三项
- **批量操作**：多选后底部浮出操作条，支持「全部打开（后台）」「移到文件夹」「删除」「取消选择」，不再只能批量删
- **右键「在此新建」**：文件夹上直接往里建卡片，书签上则在当前目录建，建完提示已添加到哪个文件夹
- **测试**：新增 `tests/p0.js` 37 项断言，总数 107 → 154 全绿

### v0.2.1（2026-12-15）

修掉 v0.2.0 里最刺眼的那个后遗症：**所有没取到真图标的卡片长得一模一样**。

- **默认地球图识别**：Chrome 的 `_favicon` 对没有图标缓存的站点会统一返回同一张灰色地球图。现在用 8×8 像素签名跟一张「假域名探测图」比对，认出是默认图就换回按名称分配的独立内置图标；实测 10 张全新卡片换来 10 个不同图标
- **不再闪**：站点图标先隐形，确认是真图后再显形，不会出现「一排灰地球闪一下再变」
- **空白图 / 破图**：全透明空白图同样回退内置图标
- **后台复查**：换掉之后给每个域名留一条复查链（1.5s / 4s 各一次，总量封顶 50 条），Chrome 稍后把真图标抓下来了就自动换回来
- **测试**：新增默认地球图识别、真图标保留、空白图回退等 6 项断言，测试总数 101 → 107

### v0.2.0（2026-12-15）

卡片图标可自己挑了：接入 Chrome 本机图标缓存，新增三档显示方式与手动覆盖层。

- **站点图标**：新增 `favicon` 权限，用 `chrome.runtime.getURL('/_favicon/…')` 直接读本机 Chrome 图标缓存，不联网、不经第三方图标服务；取不到或加载失败（含空白图）自动回退内置图标，不留破图
- **三档切换**：设置面板新增「卡片图标」——自动（站点图标优先）/ 手选（内置 + 手动）/ 字母块（首字母方块，色相按名称哈希恒定）；默认自动
- **手动覆盖层**：右键卡片 →「选择图标」弹出 104 个内置图标选择器，也可「使用站点图标」或「恢复自动」；覆盖层单独存 `manual_icon_map`，不污染历史自动分配的 `icon_map`
- **收尾**：删卡、清空导入时同步清理手动图标孤儿条目；新增 `tests/icons.js` 35 项断言，测试总数 66 → 101

### v0.1.0（2026-12-14）

首个自维护基线版本，在 2.3.0 基础上完成安全收口、可靠性加固、代码清理与工程化落地。

- **数据安全**：移除内置明文 WebDAV 密码；权限收窄到坚果云域名；数据损坏先备份原文再空启动；保存失败如实提示且不关弹窗；导入加二次确认、5MB 上限与「撤回导入」；手动 / 自动备份分文件存放
- **稳定性**：WebDAV 凭据 UTF-8 编码（中文 / emoji 用户名不再报错）；请求统一 20s 超时；多标签页 `storage.onChanged` 同步；弹窗内拖选文字不再误关；目录失效自动回根
- **交互**：提示改非阻塞 Toast；列数按容器宽度计算；创建文件夹弹窗只留名称；输入框保留原生右键可粘贴；版本号统一取自 manifest
- **无障碍**：弹窗 `role="dialog"` / `aria-modal` + 焦点陷阱 + 关闭归位；卡片可 Tab / Enter / Shift+F10；滑块与色板 `label[for]` 关联
- **工程**：删掉已下线「使用说明」页全部残留，样式表 1669 → 1193 行；语言包 zh / en 各 170 条；66 项 jsdom 测试入库，CI 打包前必跑

---

## ⚠️ 免责声明

本扩展为个人自用工具，与任何网站、服务商无关联；书签内容与 WebDAV 凭据均由使用者自行维护并承担风险。

## 📄 许可证

仅供个人自用，未附带开源许可证。原始「灵动导航 2.3.0」版权归其作者 chshch 所有；第三方组件遵循各自许可（Font Awesome：CC BY 4.0 / SIL OFL / MIT，Sortable.js：MIT）。
