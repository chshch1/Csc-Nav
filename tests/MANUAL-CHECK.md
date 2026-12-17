# 装包后手动核对清单

自动测试（`npm test` 260 项 + `node tests/e2e-smoke.js` 11 项）覆盖不到的，靠这份清单在真机上过一遍。
每次发版前跑 5 分钟，顺序照做即可。

## 1. 安装与覆盖

- [ ] `chrome://extensions/` 开「开发者模式」，**加载已解压**指向仓库根目录，无报错气泡
- [ ] 记下扩展 ID：应与上一版一致（`bdlacgfldlahjkhfnjjgmeaokmaaabkl`），不一致说明 key 换了，老数据不会跟着走
- [ ] 用 `CscNav_v<版本>_release.crx` 覆盖安装（企业策略 / Chrome for Testing），版本号变成新版、书签与图标仍在
- [ ] 扩展详情里权限只有 `favicon`、`storage`、`unlimitedStorage` 与坚果云域名，没有新增权限弹窗

## 2. 新标签页

- [ ] 新开标签页直接是导航页，不是 Chrome 默认页
- [ ] 卡片、文件夹、背景图、主题（深色/亮色/跟随系统）都正常
- [ ] 站点图标（`_favicon`）真实显示，不是统一的地球图；同 origin 的多张卡不会长一个样
- [ ] 拖一张卡换位置 → 刷新页面顺序还在
- [ ] 刷新后 `chrome.storage.local` 里 `bookList` 与 `localStorage` 条数一致（扩展详情 → 检查视图 → Console）
- [ ] 清掉站点数据后再开：数据从镜像自动回填，手动图标（两层）也在

## 3. 弹窗与快捷键

- [ ] 点工具栏图标，弹窗里「总卡片 / 书签 / 文件夹」三个数字与首页统计一致
- [ ] `Alt+Shift+N` 打开导航页、`Alt+Shift+S` 聚焦搜索框（`chrome://extensions/shortcuts` 里可改）
- [ ] 弹窗「打开导航主页」「打开设置」都能跳到对应位置（`#settings` 直达设置面板）

## 4. 备份与恢复

- [ ] 设置 → 导出备份，文件顶层有 `schemaVersion`、`version`、`timestamp`、`totalItems`、`data`
- [ ] 手动改坏一份备份（塞一条 `javascript:alert(1)`、把两个文件夹改成互指父级）再导入：
  应提示「剔除 N 项」，导入后列表里没有那条坏网址、没有绕圈的目录
- [ ] 用 v0.4.x 导出的老备份（裸数组）导入，全部书签正常进来
- [ ] WebDAV 备份成功 → 历史版本列表里出现新条目（文件名 `lingdong_nav_YYYYMMDD-HHmmss.json`）→ 选一个旧版本恢复成功
- [ ] 「撤销」能把刚才的导入退回原状

## 5. 图标库

- [ ] 104 个内置图标恒常显示，被别的卡片占用的那格是琥珀色高亮 + 右上角圆点
- [ ] 点高亮格：原卡片回到自动、当前卡片接管，Toast 写明「已释放「XX」的图标」
- [ ] 「恢复自动」只清当前卡片；「全部恢复」清掉整层，Toast 报个数
- [ ] 亮色档下图标库按钮与网格没有深色块残留

## 6. 发布产物

- [ ] `dist/SHA256SUMS.txt` 里的 hash 与下载到的 crx / zip 一致（`sha256sum -c`）
- [ ] `dist/extension-id.txt` 与上面记下的扩展 ID 一致
- [ ] Release 页附件齐全：crx、zip、`SHA256SUMS.txt`、`extension-id.txt`
