# 灵动导航 · 书签管家（Csc-Nav）

一个纯前端的 Chrome 新标签页书签导航扩展：卡片式展示网址、文件夹分类、拖拽排序、本地搜索、个性化外观、坚果云 WebDAV 备份。**没有后端、不埋点、不联网收集数据**，所有内容都留在本机浏览器里。

当前版本：**v0.1.0**（首个自维护基线版本）

> 本项目基于「灵动导航 2.3.0」（作者 chshch）修改完善，代码重写与清理后从 0.1.0 重新起版。

---

## 功能

- **卡片网格**：书签与文件夹两种卡片；图标按名称哈希从 100+ FontAwesome 图标池分配并持久化，删除时回收
- **增 / 改 / 删**：弹窗录入，逐字段校验（红绿提示、Enter 提交）；删除两步确认，删除文件夹级联删除子项
- **文件夹**：点卡片进入、`Backspace` 返回上级、顶部按钮自动变「主页」；目录只有一层，不支持嵌套
- **拖拽排序**：拖动调整位置；拖到文件夹上停留 0.8 秒弹确认后移入
- **本地搜索优先**：名称 / URL / 域名模糊匹配，200ms 防抖，下拉建议（卡片 + 历史，最多 5 条），命中高亮；点搜索引擎按钮可切到百度 / 谷歌 / 必应 / 微信 / 头条 / 360 网页搜索
- **右键菜单**：打开、复制链接、修改、删除、移入 / 移出文件夹
- **个性化**：每行列数（8–16，按容器实际宽度计算）、卡片字号、奇偶行配色、透明度、行列间距、自定义背景图（≤ 2MB）
- **中英双语**：zh / en 各 170 条文案，跟随浏览器语言，`index.html?lang=en` 可显式指定
- **数据进出**：本地 JSON 导出 / 导入（二次确认 + 5MB 上限 + 导入前快照，可一键「撤回导入」）、坚果云 WebDAV 手动备份 / 恢复、每日首次打开自动备份
- **工具栏弹窗**：点扩展图标看卡片统计，一键打开导航页或设置
- **统计浮窗**：右下角悬停查看总卡片、书签、文件夹、当前目录数量
- **键盘可用**：卡片可 Tab 聚焦、Enter 打开、Shift+F10 出右键菜单；弹窗内焦点陷阱、Esc 关闭、关闭后焦点归位

## 安装

### 日常自用（推荐）

1. 下载 `Csc-Nav-x.y.z.zip` 解压，或克隆本仓库
2. 打开 `chrome://extensions/`，右上角开启「开发者模式」
3. 点「加载已解压的扩展程序」，选择含 `manifest.json` 的那一层目录
4. 新开标签页即可看到导航页；点工具栏图标打开概览弹窗

同一个浏览器只能有一个扩展接管新标签页，如已装其他新标签页扩展请先停用。

### 要不要装 crx

`.crx` 适合企业策略下发（`ExtensionInstallForcelist`）、Chrome for Testing 或归档留存。从 Chrome 137 起官方 Chrome 只能从应用商店装扩展，双击 `.crx` 会被拒绝，日常自用请用「加载已解压」。

## 打包

```bash
./tools/pack_crx.sh          # → dist/Csc-Nav-<manifest 版本>.crx + 同名 .zip
```

- 只把扩展运行需要的文件拷进临时目录再交给 Chrome 打包：`.git`、`.github`、`tools`、`tests`、`node_modules`、`dist`、`*.pem`、`package*.json` 都不进包
- 签名密钥 `key.pem` 首次运行自动生成并留在仓库根目录（已 gitignore，**不要提交**）。同一个 key 签出的扩展 ID 恒定，升级可覆盖安装；当前 key 对应 `bdlacgfldlahjkhfnjjgmeaokmaaabkl`
- 换机器打包时要把 `key.pem` 一起带走，否则等于发布了一个新扩展
- 底层调用 Chrome 自带 `--pack-extension`，无额外依赖；`CHROME_BIN` 可指定浏览器路径

改完文件自动重打包（需 `inotify-tools`）：

```bash
while inotifywait -qr -e modify,create,delete,move --exclude '(dist|\.git)' .; do ./tools/pack_crx.sh; done
```

## 测试

```bash
npm install      # 只装 jsdom，不是运行时依赖
npm test
```

`npm test` 依次跑：

| 脚本 | 覆盖内容 |
| --- | --- |
| `tests/check-static.js` | 版本号单一来源、中英文案键对齐且无冗余无缺失、manifest 引用文件存在 |
| `tests/core.js` | 卡片增删改查、文件夹导航、右键菜单、拖拽、localStorage 落盘 |
| `tests/popup-mirror.js` | 工具栏弹窗统计、`chrome.storage.local` 镜像回填 |
| `tests/backdrop.js` | 遮罩点击判定（弹窗内拖选文字不误关） |
| `tests/modal-mode.js` | 添加 / 文件夹模式切换与校验时机 |
| `tests/fixes.js` | 保存失败提示、数据损坏备份、导入撤回、卡片键盘可达、多标签页同步、版本号跟随 manifest |

共 66 项断言，全部在 jsdom 里跑，无需浏览器。

## 发版

版本号只有一个权威来源：`manifest.json`。`package.json` 与 `main.js` 的兜底常量必须同步（`npm test` 会校验）。

```bash
# 1) 改 manifest.json / package.json 的 version，更新 README 更新日志
# 2) 提交推送
git commit -am "chore: bump to v0.1.1" && git push origin main
# 3) 打标签，CI 自动打包并发 Release
git tag -a v0.1.1 -m "v0.1.1" && git push origin v0.1.1
```

`.github/workflows/build-crx.yml` 的行为：

- push 到 `main`：装依赖 → 跑 `npm test` → 打包 → 上传 Actions artifact（不发 Release）
- 打 `v*` 标签：以上全做，另外校验标签版本与仓库版本一致（不一致直接失败，避免 tag 与代码各说各话），打包后自动建 Release 并附 crx + zip
- 首次使用前把签名密钥存进仓库 secret（只需一次）：`base64 -w0 key.pem | gh secret set CRX_KEY -R chshch1/Csc-Nav`

## 数据与隐私

- 书签、设置、语言、背景图存在扩展的 `localStorage`；`bookList`、`nav_settings`、背景设置额外镜像一份到 `chrome.storage.local`，清缓存后可自动回填
- 数据损坏（`bookList` 解析失败）时不会静默清空：原文另存为 `bookList_corrupt_<时间戳>`，本次以空列表启动并给出告警，也不会用示例数据覆盖
- WebDAV 用户名与应用密码以明文存于 `localStorage`，只用于直连 `dav.jianguoyun.com`，不经过任何第三方服务器
- 权限只有 `storage` 与 `https://dav.jianguoyun.com/*`；没有任何埋点、统计或远程配置请求

## 目录结构

按 Chrome 官方示例的标准扩展布局：清单与两个入口页面在根目录，其余按类型分目录，不额外嵌套 `src/`、`vendor/`、`assets/`。

```
Csc-Nav/                    ← 加载扩展时选这一层（manifest.json 在根）
├── manifest.json           # MV3 清单：接管新标签页 + 工具栏弹窗
├── index.html              # 新标签页主界面
├── popup.html              # 工具栏弹窗
├── css/
│   ├── style.css           # 项目样式（卡片网格、设置面板、Toast）
│   └── all.min.css         # Font Awesome 6.4.0 图标字体样式
├── js/
│   ├── main.js             # 主逻辑（卡片、目录、搜索、设置、WebDAV、镜像）
│   ├── lang.js             # zh / en 语言包
│   ├── popup.js            # 弹窗逻辑
│   └── sortable.min.js     # Sortable.js 1.15.0（MIT）
├── fonts/                  # Font Awesome 字重（solid / brands）
├── icons/                  # 16 / 32 / 48 / 128 扩展图标
├── images/bg.jpg           # 默认背景图
├── _locales/               # 扩展名称与描述（zh_CN / en）
├── tools/pack_crx.sh       # 一键打包 crx + zip
├── tests/                  # jsdom 回归 + 静态检查
├── package.json            # 仅用于跑测试
├── .github/workflows/      # CI：测试、打包、打 tag 发 Release
├── README.md
└── .gitignore
```

`tools/`、`tests/`、`.github/`、`package*.json`、`README.md` 都不会进 crx 包。

## 第三方资源

- `css/all.min.css` + `fonts/`：Font Awesome 6.4.0（CC BY 4.0 / SIL OFL / MIT），本地引用、离线可用，只打包 solid / brands 两个字重
- `js/sortable.min.js`：Sortable.js 1.15.0（MIT）
- `images/bg.jpg`：默认背景图，可在设置里换成自己的图片或恢复默认

## 更新日志

### v0.1.0（2026-12-14）

首个自维护基线版本。在「灵动导航 2.3.0」基础上完成安全收口、可靠性加固、全面自查与代码清理，测试与 CI 一并落地。

**数据安全**

- 移除内置的明文 WebDAV 应用密码，凭据只能由用户自己填写
- 权限从 `<all_urls>` 收窄到 `https://dav.jianguoyun.com/*`，删除未使用的 `tabs`
- `bookList` / `nav_settings` / 背景设置镜像到 `chrome.storage.local`，清缓存后自动回填
- 数据损坏不再静默清空：原文另存 `bookList_corrupt_<时间戳>`，跳过示例数据填充并告警
- 保存失败（配额满等）明确提示且保持弹窗，不再「假装添加成功」
- 导入加二次确认、5MB 上限与导入前快照，新增「撤回导入」一键还原
- 手动备份与每日自动备份分文件存放（`lingdong_nav_auto_backup.json`），恢复时先手动后自动

**稳定性**

- WebDAV 凭据按 UTF-8 转 base64，中文 / emoji 用户名不再抛 `InvalidCharacterError`
- 所有 WebDAV 请求加 20 秒超时，网络卡住不再永远「⏳ 正在上传」
- 监听 `chrome.storage.onChanged`，多标签页同时打开不再互相覆盖
- 弹窗内拖选文字 / 拖滑块不再误关弹窗（要求遮罩内按下且松开才算点击遮罩）
- 背景图超配额时给出明确提示；目录被删除后自动回根目录

**界面与交互**

- 提示由模态弹窗改为右上角非阻塞 Toast，可叠加
- 「每行最大卡片数量」按容器实际宽度计算，任意分辨率生效，配色分组不再错位
- 创建文件夹弹窗只保留名称字段；添加卡片页的「创建文件夹」复选框恢复为正常小方块，勾选时标题与字段同步切换
- 输入框内保留浏览器原生右键菜单，可正常粘贴
- 列表渲染不再重建 Sortable 实例
- 版本号统一取自 `manifest.json`，界面与工具栏弹窗不会再出现版本对不上

**无障碍**

- 弹窗补 `role="dialog"` / `aria-modal` / `aria-labelledby`，打开时焦点进入、Tab 在弹窗内循环、关闭后焦点归位
- 卡片可 Tab 聚焦、Enter 打开、Shift+F10 出右键菜单
- 滑块与色板用 `label[for]` 关联，WebDAV 输入框补隐藏 label

**工程**

- 移除已下线的「详细使用说明」页全部残留（样式、脚本、文案），样式表从 1669 行精简到 1193 行
- 语言包清理到 zh / en 各 170 条，一键校验中英对齐、无冗余、无缺失
- 表单校验合并为一份实现，编辑弹窗统一入口，去掉 `window.__*` 全局通信
- 66 项 jsdom 回归入库，`npm test` 一键跑；CI 打包前先跑测试，标签版本与仓库版本不一致直接失败
