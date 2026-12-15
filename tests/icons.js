// 卡片图标三档（自动 / 手选 / 字母块）+ 手动覆盖层 + favicon 权限 回归
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const DIR = path.resolve(__dirname, '..');
const results = [];
function check(name, ok, extra) {
    results.push(ok);
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  -> ' + extra : ''));
}

function boot(options) {
    options = options || {};
    const dom = new JSDOM(fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), {
        url: 'https://localhost/index.html',
        runScripts: 'dangerously',
        pretendToBeVisual: true
    });
    const { window } = dom;
    window.matchMedia = window.matchMedia || function() {
        return { matches: false, addListener() {}, removeListener() {} };
    };
    if (options.seed) window.localStorage.setItem('bookList', options.seed);
    if (options.settings) window.localStorage.setItem('nav_settings', options.settings);
    if (options.manual) window.localStorage.setItem('manual_icon_map', options.manual);
    if (options.iconMap) window.localStorage.setItem('icon_map', options.iconMap);
    if (!options.noChrome) window.chrome = {
        runtime: {
            getManifest: function() { return { version: '9.9.9' }; },
            getURL: function(p) { return 'chrome-extension://bdlacgfldlahjkhfnjjgmeaokmaaabkl' + p; }
        },
        storage: {
            local: {
                set: function(obj, cb) { if (cb) cb(); },
                get: function(keys, cb) { if (cb) cb({}); }
            },
            onChanged: { addListener: function() {} }
        }
    };
    ['js/sortable.min.js', 'js/lang.js', 'js/main.js'].forEach(function(f) {
        let code = fs.readFileSync(path.join(DIR, f), 'utf8');
        if (f.endsWith('lang.js')) code = code.replace('const LANG_DATA', 'window.LANG_DATA');
        window.eval(code);
    });
    return window;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const SEED = JSON.stringify([
    { id: 'f1', name: '工作', type: 'folder', children: [] },
    { id: 'b1', name: '百度一下', url: 'https://www.baidu.com', type: 'bookmark' },
    { id: 'b2', name: 'GitHub', url: 'https://github.com', type: 'bookmark' }
]);

function cardsIn(window) {
    return Array.from(window.document.querySelectorAll('#urlList .url-card'));
}
function cardById(window, id) {
    return window.document.querySelector('#urlList .url-card[data-id="' + id + '"]');
}

(async () => {
    // ---------- 1. manifest 必须声明 favicon 权限 ----------
    {
        const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
        const perms = manifest.permissions || [];
        check('manifest 声明 favicon 权限', perms.indexOf('favicon') > -1, perms.join(','));
        check('manifest 仍保留 storage 权限', perms.indexOf('storage') > -1, perms.join(','));
    }

    // ---------- 2. 默认档 = 自动：站点图标优先 ----------
    {
        const window = boot({ seed: SEED });
        await wait(300);
        const card = cardById(window, 'b1');
        const img = card && card.querySelector('img.icon-favicon');
        check('自动档渲染站点图标 <img>', !!img);
        const src = img ? img.getAttribute('src') : '';
        check('站点图标走 _favicon 接口并带 pageUrl/size',
            /\/_favicon\/\?pageUrl=https%3A%2F%2Fwww\.baidu\.com&size=32$/.test(src), src);
        check('站点图标带内置图标回退类名',
            !!(img && /^fas fa-/.test(img.getAttribute('data-fallback-cls'))), img && img.getAttribute('data-fallback-cls'));
        window.close();
    }

    // ---------- 3. 图标加载失败要回退成内置图标，不能留破图 ----------
    {
        const window = boot({ seed: SEED });
        await wait(300);
        const card = cardById(window, 'b2');
        const img = card.querySelector('img.icon-favicon');
        const fallbackCls = img.getAttribute('data-fallback-cls');
        img.dispatchEvent(new window.Event('error'));
        const after = cardById(window, 'b2');
        check('图标加载失败后 <img> 被替换', !after.querySelector('img.icon-favicon'));
        const icon = after.querySelector('i.url-icon');
        check('回退图标使用原本的内置图标类名', !!(icon && icon.className.indexOf(fallbackCls) === 0),
            icon && icon.className);
        window.close();
    }

    // ---------- 4. 手选档：不请求站点图标，用内置图标 ----------
    {
        const window = boot({ seed: SEED, settings: JSON.stringify({ iconMode: 'manual' }) });
        await wait(300);
        const card = cardById(window, 'b1');
        check('手选档不渲染站点图标', !card.querySelector('img.icon-favicon'));
        check('手选档渲染内置图标', /fas fa-/.test(card.querySelector('i.url-icon').className));
        window.close();
    }

    // ---------- 5. 字母块档：首字母 + 色相 ----------
    {
        const window = boot({ seed: SEED, settings: JSON.stringify({ iconMode: 'letter' }) });
        await wait(300);
        const card = cardById(window, 'b1');
        const letter = card.querySelector('.icon-letter');
        check('字母块档渲染字母块', !!letter);
        check('字母块取名称首字（中文取整字）', letter && letter.textContent.trim() === '百', letter && letter.textContent);
        check('字母块带稳定色相', !!(letter && /--icon-hue:\d+/.test(letter.getAttribute('style'))),
            letter && letter.getAttribute('style'));
        const gh = cardById(window, 'b2').querySelector('.icon-letter');
        check('英文名称转大写首字母', gh && gh.textContent.trim() === 'G', gh && gh.textContent);
        window.close();
    }

    // ---------- 6. 文件夹图标不受档位影响 ----------
    {
        const window = boot({ seed: SEED, settings: JSON.stringify({ iconMode: 'letter' }) });
        await wait(300);
        const folder = cardById(window, 'f1');
        check('文件夹仍是 fa-folder', /fas fa-folder/.test(folder.querySelector('i.url-icon').className));
        check('文件夹不显示字母块', !folder.querySelector('.icon-letter'));
        window.close();
    }

    // ---------- 7. iconMap 历史自动分配不会被当成手动指定 ----------
    {
        const iconMap = JSON.stringify({ b1: 'fas fa-star', b2: 'fas fa-rocket' });
        const window = boot({ seed: SEED, iconMap: iconMap });
        await wait(300);
        const card = cardById(window, 'b1');
        check('icon_map 里的历史自动图标不影响自动档取站点图标', !!card.querySelector('img.icon-favicon'));
        check('旧 icon_map 不会被写进手动覆盖层', window.localStorage.getItem('manual_icon_map') === null,
            String(window.localStorage.getItem('manual_icon_map')));
        const fallback = card.querySelector('img.icon-favicon').getAttribute('data-fallback-cls');
        check('历史自动图标充当站点图标的回退图标', fallback === 'fas fa-star', fallback);
        window.close();
    }

    // ---------- 8. 手动覆盖层：右键「选择图标」→ 内置图标 ----------
    {
        const window = boot({ seed: SEED, settings: JSON.stringify({ iconMode: 'letter' }) });
        await wait(300);
        const doc = window.document;
        const card = cardById(window, 'b1');
        card.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
        await wait(100);
        const menu = doc.querySelector('.custom-context-menu');
        const labels = menu ? Array.from(menu.querySelectorAll('button')).map((b) => b.textContent.trim()) : [];
        check('右键菜单出现「选择图标」', labels.some((x) => /选择图标|Pick icon/.test(x)), labels.join('|'));
        const btn = menu && Array.from(menu.querySelectorAll('button')).find((b) => /选择图标|Pick icon/.test(b.textContent));
        if (btn) btn.click();
        await wait(200);
        const picker = doc.querySelector('.icon-picker-modal');
        check('图标选择器弹窗打开', !!picker);
        const items = picker ? picker.querySelectorAll('.icon-picker-item') : [];
        check('图标选择器渲染图标池（104 个）', items.length === 104, String(items.length));
        let stored = null;
        if (items.length) {
            items[0].click();
            await wait(250);
            stored = JSON.parse(window.localStorage.getItem('manual_icon_map') || '{}');
        }
        check('手动图标写入 manual_icon_map',
            !!(stored && stored.b1 && stored.b1.type === 'fa' && /^fas fa-/.test(stored.b1.value)),
            JSON.stringify(stored));
        const after = cardById(window, 'b1');
        check('手动图标覆盖字母块档', !!after.querySelector('i.url-icon') && !after.querySelector('.icon-letter'),
            after.querySelector('i.url-icon') && after.querySelector('i.url-icon').className);
        check('选择后弹窗关闭', !doc.querySelector('.icon-picker-modal'));
        window.close();
    }

    // ---------- 9. 手动层选「使用站点图标」+ 恢复自动 ----------
    {
        const window = boot({ seed: SEED, settings: JSON.stringify({ iconMode: 'manual' }) });
        await wait(300);
        const doc = window.document;
        cardById(window, 'b1').dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
        await wait(100);
        const menu = doc.querySelector('.custom-context-menu');
        Array.from(menu.querySelectorAll('button')).find((b) => /选择图标|Pick icon/.test(b.textContent)).click();
        await wait(200);
        doc.querySelector('#iconPickSite').click();
        await wait(250);
        check('「使用站点图标」在手动档也生效', !!cardById(window, 'b1').querySelector('img.icon-favicon'));
        check('手动层记录 type=favicon',
            JSON.parse(window.localStorage.getItem('manual_icon_map') || '{}').b1.type === 'favicon');

        cardById(window, 'b1').dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
        await wait(100);
        Array.from(doc.querySelector('.custom-context-menu').querySelectorAll('button'))
            .find((b) => /选择图标|Pick icon/.test(b.textContent)).click();
        await wait(200);
        doc.querySelector('#iconPickReset').click();
        await wait(250);
        const map = JSON.parse(window.localStorage.getItem('manual_icon_map') || '{}');
        check('「恢复自动」清掉手动图标', map.b1 === undefined, JSON.stringify(map));
        check('恢复后回到该档默认（内置图标）',
            !cardById(window, 'b1').querySelector('img.icon-favicon') &&
            /fas fa-/.test(cardById(window, 'b1').querySelector('i.url-icon').className));
        window.close();
    }

    // ---------- 10. 设置面板三档按钮 ----------
    {
        const window = boot({ seed: SEED });
        await wait(300);
        const doc = window.document;
        const group = doc.getElementById('iconModeGroup');
        check('设置面板有图标三档按钮', !!group && group.querySelectorAll('button[data-icon-mode]').length === 3);
        const letterBtn = () => group.querySelector('button[data-icon-mode="letter"]');
        const autoBtn = () => group.querySelector('button[data-icon-mode="auto"]');
        letterBtn().click();
        await wait(250);
        const saved = JSON.parse(window.localStorage.getItem('nav_settings') || '{}');
        check('切换档位写入 nav_settings.iconMode', saved.iconMode === 'letter', JSON.stringify(saved));
        check('切换后立即重渲染为字母块', !!cardById(window, 'b1').querySelector('.icon-letter'));
        check('切换后按钮高亮跟随', letterBtn().classList.contains('active'));
        check('其他档位按钮不高亮', !autoBtn().classList.contains('active'));
        window.close();
    }

    // ---------- 11. 非扩展环境（读不到图标缓存）自动降级 ----------
    {
        const window = boot({ seed: SEED, noChrome: true });
        await wait(300);
        const card = cardById(window, 'b1');
        check('没有 chrome.runtime.getURL 时不渲染站点图标', !card.querySelector('img.icon-favicon'));
        check('没有图标缓存时回退内置图标', /fas fa-/.test(card.querySelector('i.url-icon').className));
        window.close();
    }

    const passed = results.filter(Boolean).length;
    console.log('\n' + passed + '/' + results.length + ' passed');
    process.exit(passed === results.length ? 0 : 1);
})();
