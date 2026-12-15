// 静态检查：版本号单一来源 + 中英文案键完全对齐、无冗余、无缺失
// 任何一项不通过都让 CI 直接失败，避免再出现「装的是 2.6.0、弹窗写着 2.4.0」这类漂移。
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const manifest = JSON.parse(read('manifest.json'));

const { createSuite } = require('./harness');
const suite = createSuite('check-static');
const check = suite.check;

// ---------- 1. 版本号只有一个权威来源：manifest.json ----------
check('manifest 版本号格式为 X.Y.Z', /^\d+\.\d+\.\d+$/.test(manifest.version), manifest.version);

const mainJs = read('js/main.js');
const popupJs = read('js/popup.js');

check('main.js 通过 chrome.runtime.getManifest() 读版本号',
    mainJs.includes('chrome.runtime.getManifest().version'));
check('popup.js 通过 chrome.runtime.getManifest() 读版本号',
    popupJs.includes('chrome.runtime.getManifest().version'));

// 非扩展环境（jsdom 测试、直接开 index.html）需要兜底常量，这个常量必须和 manifest 一致
const fallback = mainJs.match(/version:\s*EXT_VERSION\s*\|\|\s*'([\d.]+)'/);
check('main.js 版本兜底常量与 manifest 一致',
    !!fallback && fallback[1] === manifest.version,
    fallback ? '兜底 ' + fallback[1] + ' / manifest ' + manifest.version : '未找到兜底常量');

// 不允许再出现手写死的 UI 版本号（历史 bug：popup 写死 2.4.0）
check('popup.js 不再有硬编码版本常量', !/const APP_VERSION = '\d/.test(popupJs));
// 历史上 popup.html 里写过 v2.4.0，脚本虽然在运行时覆盖，但刷新瞬间会闪出旧号
check('popup.html 不留硬编码版本号', !/id="appVersion">\s*v\d/.test(read('popup.html')));

// index.html / popup.html 引用的脚本文件必须真实存在，且 sanitize.js 要排在 main.js 之前
const indexHtml = read('index.html');
const scriptSrcs = [...indexHtml.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
const missingScripts = scriptSrcs.filter((f) => !fs.existsSync(path.join(ROOT, f)));
check('index.html 引用的脚本全部存在', missingScripts.length === 0, JSON.stringify(missingScripts));
check('js/sanitize.js 在 js/main.js 之前加载',
    indexHtml.indexOf('js/sanitize.js') > 0 && indexHtml.indexOf('js/sanitize.js') < indexHtml.indexOf('js/main.js'));

// ---------- 2. 文案键：中英对齐、无冗余、无缺失 ----------
const langSrc = read('js/lang.js');

function keysOf(lang) {
    const start = langSrc.indexOf(lang + ': {');
    if (start < 0) return [];
    const body = langSrc.slice(start);
    const end = body.indexOf('\n    }');
    return [...body.slice(0, end).matchAll(/^\s{8}([A-Za-z0-9_]+):/gm)].map((m) => m[1]);
}

const zhKeys = keysOf('zh');
const enKeys = keysOf('en');
check('lang.js 含 zh / en 两套文案', zhKeys.length > 0 && enKeys.length > 0, zhKeys.length + ' / ' + enKeys.length);

const onlyZh = zhKeys.filter((k) => !enKeys.includes(k));
const onlyEn = enKeys.filter((k) => !zhKeys.includes(k));
check('中英文案键完全一致', onlyZh.length === 0 && onlyEn.length === 0,
    '仅中文 ' + JSON.stringify(onlyZh) + ' 仅英文 ' + JSON.stringify(onlyEn));

const code = ['index.html', 'popup.html', 'js/main.js', 'js/popup.js'].map(read).join('\n');
const used = new Set();
for (const m of code.matchAll(/\bt\(\s*'([A-Za-z0-9_]+)'/g)) used.add(m[1]);
for (const m of code.matchAll(/data-i18n(?:-title|-placeholder|-aria-label)?="([A-Za-z0-9_]+)"/g)) used.add(m[1]);

const missing = [...used].filter((k) => !zhKeys.includes(k));
check('代码里用到的文案键都有定义', missing.length === 0, JSON.stringify(missing));

const unused = zhKeys.filter((k) => !used.has(k));
check('没有定义了却没人用的文案键', unused.length === 0, JSON.stringify(unused));

// ---------- 3. 清单文件引用的资源都要真实存在 ----------
const referenced = []
    .concat(manifest.icons ? Object.values(manifest.icons) : [])
    .concat((manifest.content_scripts || []).flatMap((c) => [].concat(c.js || [], c.css || [])));
const missingFiles = referenced.filter((f) => !fs.existsSync(path.join(ROOT, f)));
check('manifest 引用的资源文件都存在', missingFiles.length === 0, JSON.stringify(missingFiles));

// ---------- 4. 设置面板：WebDAV 两个输入框 + 四个按钮必须挤在同一行 ----------
const settingsHtml = read('index.html');
const styleCss = read('css/style.css');
const rowBlock = styleCss.match(/\.webdav-config-row \{([\s\S]*?)\}/);
check('WebDAV 行不换行（flex-wrap: nowrap）',
    !!(rowBlock && /flex-wrap:\s*nowrap/.test(rowBlock[1])),
    rowBlock ? rowBlock[1].replace(/\s+/g, ' ').trim() : '未找到 .webdav-config-row');
const webdavRow = (settingsHtml.match(/<div class="webdav-config-row">([\s\S]*?)<\/div>/) || [])[1] || '';
check('WebDAV 行内是 2 个输入框 + 4 个按钮',
    (webdavRow.match(/<input /g) || []).length === 2 && (webdavRow.match(/class="settings-action-btn webdav-btn"/g) || []).length === 4,
    'input ' + (webdavRow.match(/<input /g) || []).length + ' / button ' + (webdavRow.match(/class="settings-action-btn webdav-btn"/g) || []).length);
check('「测试连接」已收短为「测试」', !settingsHtml.includes('>测试连接<'));
check('「历史版本」按钮已收短为「历史」', !/>历史版本<\/span>/.test(settingsHtml));
// ---------- 5. 亮色档必须覆盖到「深色档写死底色」的关键控件 ----------
const lightCritical = [
    '.engine-buttons', '.engine-btn', '.toolbar-buttons', '.tool-btn', '.search-wrapper',
    '.input-group input', '.input-group label', '.modal-content', '.settings-action-btn',
    '#folderSelect', 'input[type="range"]', '.color-item-single input[type="color"]',
    '.stats-float-toggle', '.stats-float-content', '.modal-btn', '.modal-btn.confirm-btn',
    '.icon-picker-item', '.icon-picker-item.in-use'
];
const lightCss = styleCss;
const uncovered = lightCritical.filter((sel) => {
    const needle = 'html[data-theme="light"] ' + sel;
    return !lightCss.includes(needle);
});
check('亮色档覆盖所有关键控件（不留深色块）', uncovered.length === 0, JSON.stringify(uncovered));

check('「撤回导入」按钮已收短为「撤销」',
    /data-i18n="undoImport">撤销</.test(settingsHtml) && !/撤回导入<\/span>/.test(settingsHtml));

// 图标选择器：一屏铺满 104 个图标（不再限高）；两个按钮文案短且居中
const css = read('css/style.css');
const pickerGrid = (css.match(/\.icon-picker-grid \{[^}]*\}/) || [''])[0];
check('图标选择器网格不再限高（一屏显示全部）',
    /max-height:\s*none/.test(pickerGrid) && !/max-height:\s*\d+vh/.test(pickerGrid), pickerGrid.replace(/\s+/g, ' ').slice(0, 90));
check('图标选择器加宽到可排 13 列',
    /\.icon-picker-content \{[^}]*780px/.test(css) && /minmax\(48px/.test(pickerGrid));
const pickerActions = (css.match(/\.icon-picker-actions \.settings-action-btn \{[^}]*\}/) || [''])[0];
check('图标选择器两个按钮居中', /justify-content:\s*center/.test(pickerActions), pickerActions.replace(/\s+/g, ' '));

// ---------- 6. 本轮回修：设置面板滚动、popup 单一语言包、最低 Chrome 版本 ----------
const settingsBody = (css.match(/#settingsModal \.modal-body \{[^}]*\}/) || [''])[0];
check('设置面板内容区自己滚（标题不跟着滚走）', /overflow-y:\s*auto/.test(settingsBody), settingsBody.replace(/\s+/g, ' '));
const modalBody = (css.match(/\.modal-body \{[^}]*\}/) || [''])[0];
check('.modal-body 可收缩（min-height: 0）', /min-height:\s*0/.test(modalBody), modalBody.replace(/\s+/g, ' '));

check('popup 不再自带一套文案词典', !/const TEXT\s*=/.test(popupJs));
const popupHtml = read('popup.html');
check('popup.html 先加载 lang.js 再加载 popup.js',
    popupHtml.indexOf('js/lang.js') > -1 && popupHtml.indexOf('js/lang.js') < popupHtml.indexOf('js/popup.js'));

check('manifest 声明最低 Chrome 版本 104（favicon 权限）',
    parseInt(manifest.minimum_chrome_version, 10) >= 104, String(manifest.minimum_chrome_version));

// ---------- 7. 图标与默认背景：类名必须都在裁剪过的 FA 子集里 ----------
const faCss = read('css/all.min.css');
const poolBlock = (mainJs.match(/const ICON_POOL = \[([\s\S]*?)\];/) || ['', ''])[1];
const poolIcons = Array.from(poolBlock.matchAll(/"(?:fas|fab) (fa-[a-z0-9-]+)"/g)).map((m) => m[1]);
const poolMissing = poolIcons.filter((c) => faCss.indexOf('.' + c + ':before') === -1);
check('图标池 104 个类都在 css/all.min.css 里定义（裁剪后不会缺图）',
    poolIcons.length === 104 && poolMissing.length === 0,
    '池子 ' + poolIcons.length + ' 个，缺 ' + JSON.stringify(poolMissing));

const htmlIcons = new Set();
[read('index.html'), read('popup.html'), styleCss].forEach((text) => {
    Array.from(text.matchAll(/\bfa-([a-z0-9-]+)\b/g)).forEach((m) => htmlIcons.add(m[1]));
});
const skipNames = new Set(['solid', 'regular', 'brands', '2x', 'lg', 'fw', 'ul', 'li', 'spin', 'pulse',
    'border', 'fixed-width', 'inverse', 'stack']);
const htmlMissing = Array.from(htmlIcons).filter((c) => !skipNames.has(c) && faCss.indexOf('.fa-' + c + ':before') === -1);
check('页面与样式里用到的图标类也都还定义着', htmlMissing.length === 0, JSON.stringify(htmlMissing));

check('FA 兼容别名 @font-face 已清掉（只剩 6 Free / 6 Brands 两套）',
    faCss.split('@font-face').length - 1 === 2, String(faCss.split('@font-face').length - 1));

const bgRefs = (read('css/style.css') + mainJs).match(/bg\.(jpg|webp)/g) || [];
check('默认背景统一指向 WebP', bgRefs.length > 0 && bgRefs.every((r) => r === 'bg.webp'), JSON.stringify(bgRefs));
check('images/bg.webp 确实存在', fs.existsSync(path.join(ROOT, 'images/bg.webp')));

// ---------- 8. Release 资产只放 crx + zip，校验信息写进正文 ----------
const workflow = read('.github/workflows/build-crx.yml');
const releaseFiles = (workflow.match(/files:\s*\|([\s\S]*?)\n\s{10}\w/) || ['', ''])[1];
check('Release 只上传 crx 与 zip（不再堆 SHA256SUMS / extension-id 两个小文件）',
    /dist\/\*\.crx/.test(releaseFiles) && /dist\/\*\.zip/.test(releaseFiles) && !/^\s*dist\/\*\s*$/m.test(releaseFiles),
    releaseFiles.replace(/\s+/g, ' ').trim());
check('Release 正文由 RELEASE-NOTES.md 提供（大小 / SHA-256 / 扩展 ID / 安装方式）',
    /body_path:\s*dist\/RELEASE-NOTES\.md/.test(workflow) && /RELEASE-NOTES\.md/.test(workflow),
    String((workflow.match(/body_path:.*/) || [''])[0]));
check('不再同时使用 generate_release_notes（与 body_path 冲突）',
    !/generate_release_notes/.test(workflow));

suite.exit();
