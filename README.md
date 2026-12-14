# 灵动导航 · 书签管家（Csc-Nav）

一个纯前端的 Chrome 新标签页书签导航扩展：卡片式展示网址、支持文件夹分类、拖拽排序、本地搜索、个性化外观与坚果云 WebDAV 备份。**没有后端、不联网收集数据**，所有内容都留在本机浏览器里。

当前版本：**v2.6.0**（在原「灵动导航 2.3.0」基础上修复与完善）

---

## 功能特性

- **卡片网格**：书签 + 文件夹两种卡片，图标按名称哈希从 100+ FontAwesome 图标池中分配并持久化，删除时回收
- **增 / 改 / 删**：弹窗录入带逐字段校验（红绿提示 + Enter 提交）；删除为两步确认，删除文件夹级联删除子项
- **拖拽排序 / 收纳**：拖拽调整顺序；拖到文件夹上停留 0.8 秒弹确认后移入（目录只有一层，不支持嵌套）
- **文件夹导航**：点卡片进入、`Backspace` 返回上级、顶部按钮自动变「主页」
- **本地搜索优先**：对名称 / URL / 域名模糊匹配，200ms 防抖，下拉建议（卡片 + 历史，最多 5 条），命中高亮；点搜索引擎按钮可切换为百度 / 谷歌 / 必应 / 微信 / 头条 / 360 网页搜索
- **右键菜单**：打开、复制链接、修改、删除、移入 / 移出文件夹
- **个性化**：每行列数（8–16，**任何分辨率下都生效**）、卡片字号、奇偶行配色、透明度、行列间距、背景图（≤2MB）
- **中英双语**：zh / en 各 170 条文案，页面语言跟随浏览器，`index.html?lang=en` 可显式指定
- **数据进出**：本地 JSON 导出 / 导入（导入前二次确认）、坚果云 WebDAV 手动备份与恢复、每日首次打开自动备份
- **工具栏弹窗**：点扩展图标查看卡片统计，一键打开导航页 / 个性化设置
- **统计浮窗**：右下角悬停查看总卡片、书签、文件夹、当前目录数量

## 2.4.0 修复与完善

对照 2.3.0 逐一处理了此前排查出的问题：

| 类别 | 原问题 | 处理方式 |
| --- | --- | --- |
| 安全 | `getWebdavSettings()` 内置明文应用密码作为默认值 | 彻底移除默认密码，凭据只能由用户填写 |
| 安全 | `host_permissions` 为 `<all_urls>`，`tabs` 权限未使用 | 收窄到 `https://dav.jianguoyun.com/*`，删除无用权限 |
| 可靠性 | 数据只在 `localStorage`，清缓存即丢 | `bookList` / `nav_settings` 同步镜像到 `chrome.storage.local`，启动时自动回填 |
| 可用性 | 本地导入静默覆盖全部数据 | 导入前弹确认框，并统一走 `sanitizeItems()` 清洗（补 id、去重、纠正无效 parentId） |
| 可用性 | 「每行最大卡片数量」在 1600px 以下无效，1920–2399px 区间列数与配色分组不一致 | 改为按容器实际宽度动态计算列数，配色按真实列数分组 |
| 可用性 | 提示信息用模态弹窗，2 秒内挡住全页操作 | 改为右上角非阻塞 Toast，可叠加、`pre-line` 支持多行 |
| 可用性 | 全站禁用右键，输入框里无法粘贴 | 输入框 / 可编辑区域 / 有选中文本时保留浏览器原生菜单 |
| 数据安全 | 手动备份与每日自动备份写同一文件，互相覆盖 | 自动备份独立为 `lingdong_nav_auto_backup.json`，恢复时先读手动备份再回退自动备份 |
| 稳定性 | 背景图 base64 超配额时静默失败 | 保存失败给出明确提示，不再假装成功 |
| 稳定性 | 当前目录被删除后停在空目录 | `refreshList` 检测失效目录并自动回根目录 |
| 性能 | 每次渲染都销毁重建 Sortable、重复绑定 | 网格容器只绑定一次，渲染不再重建实例 |
| 国际化 | 缺 `webdavUsernamePlaceholder` 等 key，英文界面露出原始 key | 补齐 zh / en 全部 key，校验 295 个在用 key 无缺失 |
| 工程 | 版本号在 manifest / JS / 语言包三处硬编码 | 页面统一取 `APP_CONFIG.version`，仅 manifest 与 `APP_CONFIG` 两处 |
| 体验 | 点工具栏图标无任何反应 | 新增 `popup.html`：统计概览 + 打开主页 / 设置 |
| 体验 | 打开新标签页需手动点搜索框 | 启动后自动聚焦搜索框 |

## 安装（开发者模式）

1. 下载或克隆本仓库，得到包含 `manifest.json` 的完整目录
2. 打开 `chrome://extensions/`，右上角开启「开发者模式」
3. 点「加载已解压的扩展程序」，选择本目录
4. 新开标签页即可看到导航页；点工具栏图标可打开概览弹窗

> 同一个浏览器只能有一个扩展接管新标签页，如已安装其他新标签页扩展请先停用。

## 打包 crx（自动构建）

```bash
./tools/pack_crx.sh          # → dist/Csc-Nav-<版本>.crx + dist/Csc-Nav-<版本>.zip
```

- 脚本只把扩展运行需要的文件拷进临时目录再交给 Chrome 打包，`.git`、`.github`、`tools`、`tests`、`node_modules`、`dist`、`*.pem`、`package*.json` 不会进包
- 签名密钥 `key.pem` 首次运行自动生成并留在仓库根目录（已在 `.gitignore`，**不要提交**）。同一个 key 签出的扩展 ID 恒定，升级可覆盖安装；本仓库当前 key 对应的 ID 是 `bdlacgfldlahjkhfnjjgmeaokmaaabkl`
- 换机器 / 换人打包时，把 `key.pem` 一起带过去，否则等于发布了一个新扩展
- 打包实际调用 Chrome 自带的 `--pack-extension`，无需额外依赖；`CHROME_BIN` 可指定浏览器路径（Linux/macOS/Windows 通用）

改完文件自动重打包（需要 `inotify-tools`）：

```bash
while inotifywait -qr -e modify,create,delete,move --exclude '(dist|\.git)' .; do ./tools/pack_crx.sh; done
```

### 持续集成

`.github/workflows/build-crx.yml`：push 到 `main` 自动打包并上传 Actions artifact；打 `v*` 标签则额外建 GitHub Release 并附上 crx 与 zip。

首次使用前把密钥存进仓库 secret（只需一次）：

```bash
base64 -w0 key.pem | gh secret set CRX_KEY -R chshch1/Csc-Nav
```

发版流程（版本号只有 `manifest.json` 一个权威来源，先把版本改好再打标签）：

```bash
# 1) 改 manifest.json 与 package.json 的 version，同步更新 README 更新日志
# 2) 提交并推送
git commit -am "chore: bump to v2.6.0" && git push origin main
# 3) 打标签推送，CI 自动出 Release
git tag -a v2.6.0 -m "v2.6.0" && git push origin v2.6.0
```

- 标签必须是 `vX.Y.Z`；格式不对会直接失败并给出错误提示
- 打包前会校验标签版本与仓库 `manifest.json` / `package.json` 一致，**不一致直接失败**（避免 tag 与仓库版本各说各话、crx 内部版本和代码对不上）
- CI 里 `npm test` 会先跑一轮静态检查（版本号来源、中英文案键对齐、manifest 引用文件存在）和 66 项 jsdom 回归，任何一项挂了都不会发版
- tag 触发时会自动发布 Release，附 crx + zip，release notes 由 GitHub 自动生成；push 到 `main` 只打包上传 artifact、不发 Release


> 注意：从 Chrome 137 起，官方 Chrome 只能从应用商店安装扩展，双击 `.crx` 会被拒绝。crx 适合企业策略下发（`ExtensionInstallForcelist`）、Chrome for Testing、或归档留存；日常自用仍然用「加载已解压的扩展程序」。

## 数据存储与隐私

- 书签、设置、语言、背景图存在扩展的 `localStorage`；`bookList` 与 `nav_settings` 额外镜像一份到 `chrome.storage.local`
- WebDAV 用户名与应用密码以明文存于 `localStorage`，只用于直连 `dav.jianguoyun.com`，不经过任何第三方服务器
- 越权提示：扩展没有任何埋点、统计或远程配置请求

## 目录结构

按 Chrome 官方示例的标准扩展布局组织：清单与两个入口页面在根目录，其余按类型分目录存放。

```
Csc-Nav/                    ← 加载扩展时选这个目录（manifest.json 在根）
├── manifest.json           # MV3 清单：接管新标签页 + 工具栏弹窗
├── index.html              # 新标签页主界面（chrome_url_overrides 指向它）
├── popup.html              # 工具栏弹窗
├── css/
│   ├── style.css           # 项目样式（含 Toast、卡片网格、设置面板）
│   └── all.min.css         # Font Awesome 6.4.0 图标字体样式
├── js/
│   ├── main.js             # 主逻辑（卡片、目录、搜索、设置、WebDAV、镜像）
│   ├── lang.js             # zh / en 语言包
│   ├── popup.js            # 弹窗逻辑
│   └── sortable.min.js     # Sortable.js 1.15.0（MIT）
├── fonts/
│   ├── fa-solid-900.woff2  # Font Awesome 实心图标
│   └── fa-brands-400.woff2 # Font Awesome 品牌图标
├── icons/
│   ├── 16.png              # 扩展图标（工具栏 / 扩展管理页）
│   ├── 32.png
│   ├── 48.png
│   └── 128.png             # 应用商店 / 安装弹窗
├── images/
│   └── bg.jpg              # 默认背景图
├── _locales/               # 扩展名称与描述（zh_CN / en）
│   ├── zh_CN/messages.json
│   └── en/messages.json
├── tools/pack_crx.sh       # 一键打包 crx + zip（不进 crx 包）
├── tests/                  # jsdom 回归脚本 + 静态检查（不进 crx 包）
│   ├── check-static.js     # 版本号来源、中英文案键、manifest 资源引用
│   ├── core.js             # 卡片增删改查、文件夹导航、右键菜单、拖拽
│   ├── popup-mirror.js     # 工具栏弹窗统计 + chrome.storage 镜像回填
│   ├── backdrop.js         # 遮罩点击判定（拖选文字不误关）
│   ├── modal-mode.js       # 添加/文件夹模式切换与校验时机
│   └── fixes.js            # 保存失败、数据损坏、导入撤回、键盘可达、多标签同步
├── package.json            # 仅用于跑测试（jsdom），不是运行时依赖
├── package-lock.json
├── .github/workflows/      # CI：跑测试 + 自动打包、打 tag 发 Release（不进 crx 包）
├── README.md
└── .gitignore
```

> 只有 `manifest.json` 必须放在加载目录的根：`chrome_url_overrides.newtab`、`action.default_popup`、`icons`、`default_icon` 都按根目录相对路径解析。`js/`、`css/`、`fonts/`、`icons/`、`images/`、`_locales/` 均为 Chrome 官方示例（chrome-extension-samples）沿用的目录名，打包时原样进 crx，不额外嵌套 `src/`、`vendor/`、`assets/` 之类的自造层级。

## 第三方资源

- `css/all.min.css` + `fonts/`：Font Awesome 6.4.0（图标字体，本地引用，不依赖 CDN，离线可用；只打包 solid / brands 两个字重）
- `js/sortable.min.js`：Sortable.js 1.15.0（MIT）
- `images/bg.jpg`：默认背景图（可在设置里换成自己的图片或恢复默认）

## 更新日志

### v2.6.0（2026-12-14）

这一版是一次全面自查后的清理与补强，代码量净减约 600 行，同时修掉 4 个真 bug。

**A. 真 bug（用户能直接撞上的）**

| 问题 | 现象 | 处理 |
| --- | --- | --- |
| 工具栏弹窗版本号写死 | 扩展已经是 2.5.3，弹窗仍显示 v2.4.0 | 改为 `chrome.runtime.getManifest().version`，界面版本永远跟着 manifest 走 |
| 复制链接无反馈 | 右键「复制链接」成功也静默，用户不确定是否复制上 | 成功给「已复制链接」Toast（`msgCopySuccess` 此前是死文案） |
| 保存失败仍报成功 | 存储写满时提示「添加成功」，刷新后卡片消失 | `addItem` / `editItem` / `deleteItems` 返回保存结果；失败提示「保存失败」并保持弹窗不关，方便重试 |
| 数据损坏导致全清空 | `bookList` 解析失败时按空数组处理，接着任意一次保存就把原文和扩展镜像一起覆盖，等于双份数据没了 | 解析失败先把原文另存为 `bookList_corrupt_<时间戳>`，本次以空列表启动并明确告警；此状态下**不再灌入 7 条种子数据** |

**B. 死代码清理**

- `css/style.css` 1669 → 1181 行：删掉已移除的「详细使用说明」页遗留样式 460 行、`--readme-*` 变量 13 个、`.stats-badge` / `.stats-float-number` / `.settings-action-btn.primary|warning` 等无人引用的规则
- `js/main.js`：删掉 `filterCardsByKeyword`、`moveToRoot`、`initReadmeBackToTop` / `initReadmeLangToggle` 与 `init()` 里的 readme 分支、`messageModal` / `closeMessageBtn` 分支
- 语言包删掉 13 个没人引用的 key（`appVersion`、`appUpdateDate`、`ok`、`error`、`msgAddSuccess` 等），现为 zh / en 各 170 条，且 CI 保证「无冗余、无缺失」

**C. 健壮性**

- **WebDAV 凭据编码**：`btoa(username + ':' + password)` 遇到中文或 emoji 会抛 `InvalidCharacterError`（表现是点备份毫无反应），改为先 UTF-8 转字节再 base64
- **网络超时**：所有 WebDAV 请求加 20 秒 AbortSignal，坚果云无响应时不再永远卡在「⏳ 正在上传」
- **背景图也进镜像**：`saveBgSettings` 同步写 `chrome.storage.local`，清缓存后能和书签一起找回（此前只有书签 / 设置有镜像）
- **多标签页同步**：监听 `chrome.storage.onChanged`，另一个新标签页改了数据后本页自动刷新，不再「后保存的静默覆盖先保存的」
- **导入保护**：文件上限 5MB；导入前自动存一份快照，设置里新增「撤回导入」按钮，一步还原到导入前

**D. 结构与无障碍**

- 版本号收敛为**单一来源** `manifest.json`（此前 manifest / main.js / lang.js ×2 / popup.js 共 5 处）
- 启动代码移到文件末尾，不再依赖函数提升「碰巧」能跑
- 添加 / 编辑弹窗的表单校验合并为一份实现（原来两份近 90 行几乎逐字重复），改用模块内变量传校验器，去掉 `window.__addFormValidators` / `window.__editFormValidators` 全局挂载
- 编辑弹窗打开逻辑去重：右键菜单与点卡片共用 `openEditModalForItem()`
- 无障碍：所有弹窗补 `role="dialog"` / `aria-modal` / `aria-labelledby`，打开时焦点进入弹窗、Tab 在弹窗内循环、关闭后焦点归位；卡片可 Tab 聚焦、Enter 打开、Shift+F10 出右键菜单；滑块与色板用 `label[for]` 关联，WebDAV 输入框补隐藏 label
- 工具栏弹窗只有「个性化设置」一个次级按钮时，不再只占左半栏
- 生产环境 `console.log` 全部清理（保留 `warn` / `error` / `info`）
- 测试入库：49 项历史回归 + 17 项本轮修复回归（共 66 项）放进 `tests/`，`npm test` 一键跑；CI 打包前先跑测试，并在标签版本与仓库版本不一致时直接失败

### v2.5.3（2026-12-14）
- 修掉「添加卡片」弹窗里那个「注意：创建文件夹（不是添加卡片）」复选框被撑成一条长条输入框的样式问题：复选框不再继承文本框样式，恢复成 16px 的小方块，文字和图复选框同一行对齐

### v2.5.2（2026-12-14）
- 创建文件夹弹窗不再出现「网址链接」输入框，也不再出现那个「注意：创建文件夹」的复选框——从「目录」进入就锁定文件夹模式，只有名称一个字段
- 「添加卡片」里勾选 / 取消「创建文件夹」时，标题会在「创建文件夹」与「添加卡片」之间同步切换，网址栏随之隐藏 / 显示，不会再出现"标题写着创建文件夹、下面却要填网址"的矛盾状态
- 网址栏显隐统一由一处逻辑（`applyAddModalMode`）控制，切换时同时清空该字段的校验痕迹

### v2.5.1（2026-12-14）
- 修复「创建文件夹 / 添加卡片 / 修改」弹窗里点空白处就冒红字：原来输入框 `blur` 无条件校验，点一下弹窗空白就等于失焦，空的字段立刻被标红。现在只有用户真正动过的字段才在失焦时给结论，没碰过的字段失焦不做任何提示
- 校验时机重排：输入时实时反馈但空值不报错；失焦时合法就收起绿框、非法才留红字（不会再出现点一下空白就满屏绿边或红边）；点「确定」/ 按回车仍然强制校验全部字段
- 文件夹模式下取消勾选「创建文件夹」时，不再立刻给空的网址栏报「请输入网址链接」；重新勾选时同步隐藏网址栏并清掉它的提示

- 目录按 Chrome 标准扩展布局重构：`js/`（main / lang / popup / sortable）、`css/`（style / all.min）、`fonts/`（fa-solid / fa-brands）、`icons/`（16 / 32 / 48 / 128）、`images/`（bg.jpg），移除自造的 `src/`、`vendor/`、`assets/` 层级
- 删除内置「详细使用说明」页（`docs/readme.html`）及全部入口：新标签页底部链接、「关于」弹窗链接、工具栏弹窗的「使用说明」按钮、语言包里 134×2 条 `readme*` 文案
- manifest 补齐 32 号图标，`icons` 与 `action.default_icon` 同时声明 16 / 32 / 48 / 128
- Font Awesome 样式表按实际存在的字体重写 `@font-face`，删掉 4 条指向缺失字体的规则（fa-regular、v4 兼容别名），只保留 solid / brands 两条字体的 6 条族声明
- 一处视觉回归验证：图标字体、背景图、卡片网格在 1600×900 与真实扩展加载下均正常

### v2.4.2（2026-12-14）
- 修复弹窗误关：在「修改 / 添加 / 设置」等弹窗里拖选文字、拖滑块时，指针划到弹窗外再松手会触发遮罩点击而关闭弹窗。现在要求「在遮罩上按下、也在遮罩上松开」才视为点击遮罩

### v2.4.1（2026-12-14）
- 目录重构：源码进 `src/`，第三方库进 `vendor/`，图片进 `assets/`，说明页进 `docs/`；`manifest.json` 与两个入口 HTML 保留在根
- 新增 `tools/pack_crx.sh` 与 GitHub Actions 自动打包/发布流水线

### v2.4.0（2026-12-14）
- 移除内置 WebDAV 密码；收窄权限到坚果云域名；删除未使用的 `tabs` 权限
- 新增 `chrome.storage.local` 镜像与启动自动回填
- 导入加二次确认并统一数据清洗；云端恢复支持自动备份回退
- 列数改为按实际宽度计算，修复配色分组错位；提示改非阻塞 Toast
- 右键菜单放行输入框；背景图配额失败可见；目录失效自动回根
- Sortable 只绑定一次；补齐中英文 key；新增工具栏弹窗与搜索框自动聚焦

### v2.3.0（原版）
- 卡片式书签管理、文件夹、拖拽排序、本地搜索、个性化设置、WebDAV 备份

## 说明

- 第三方组件：`Sortable.min.js` 1.15.0（MIT）、Font Awesome Free（CC BY 4.0 / SIL OFL / MIT）
- 本项目基于「灵动导航 2.3.0」（作者 chshch）修改完善，仅供个人自用
