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
    if (options.fakeCanvas) installFakeCanvas(window);
    ['js/sortable.min.js', 'js/lang.js', 'js/main.js'].forEach(function(f) {
        let code = fs.readFileSync(path.join(DIR, f), 'utf8');
        if (f.endsWith('lang.js')) code = code.replace('const LANG_DATA', 'window.LANG_DATA');
        window.eval(code);
    });
    return window;
}

// jsdom 没有 canvas，也没有图片解码：这里用桩模拟「像素签名」与「图片加载完成」，
// 让默认地球图的识别逻辑可以被断言。
function installFakeCanvas(window) {
    // 探测图与「没缓存图标的站点」共用同一张默认地球图；其余站点给不同签名
    window.__GLOBE_HOSTS = ['probe.invalid', 'noicon'];
    window.HTMLCanvasElement.prototype.getContext = function() {
        const canvas = this;
        return {
            drawImage: function(img) { canvas.__drawn = img; },
            getImageData: function() {
                const src = (canvas.__drawn && canvas.__drawn.src) || '';
                const isGlobe = window.__GLOBE_HOSTS.some((h) => src.indexOf(h) > -1);
                const isBlank = src.indexOf('blank') > -1;
                const data = new Uint8ClampedArray(8 * 8 * 4);
                if (!isBlank) {
                    data[0] = isGlobe ? 91 : 7;
                    data[1] = isGlobe ? 96 : 8;
                    data[2] = isGlobe ? 102 : 9;
                    data[3] = isGlobe ? 45 : 255;
                }
                return { data: data };
            }
        };
    };
    const RealImage = window.Image;
    window.Image = function() {
        const im = new RealImage();
        // 探测图立即"加载完成"
        Object.defineProperty(im, 'naturalWidth', { value: 32, configurable: true });
        Object.defineProperty(im, 'naturalHeight', { value: 32, configurable: true });
        setTimeout(function() { if (im.onload) im.onload(); }, 0);
        return im;
    };
}

// 手动触发卡片图标的 load（jsdom 不会真的加载图片）
function fireLoad(window, img) {
    Object.defineProperty(img, 'naturalWidth', { value: 32, configurable: true });
    Object.defineProperty(img, 'naturalHeight', { value: 32, configurable: true });
    img.dispatchEvent(new window.Event('load'));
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

    // ---------- 5. 字母块档已下线：老设置静默回落自动档 ----------
    {
        const window = boot({ seed: SEED, settings: JSON.stringify({ iconMode: 'letter' }) });
        await wait(300);
        const doc = window.document;
        const card = cardById(window, 'b1');
        check('不再渲染字母块', !card.querySelector('.icon-letter'));
        check('老 letter 设置回落为自动档（渲染站点图标）', !!card.querySelector('img.icon-favicon'));
        const group = doc.getElementById('iconModeGroup');
        check('设置面板里没有「字母块」按钮', group.querySelectorAll('button[data-icon-mode]').length === 2,
            Array.from(group.querySelectorAll('button')).map((b) => b.dataset.iconMode).join(','));
        check('回落档位在按钮上高亮为「自动」',
            group.querySelector('button[data-icon-mode="auto"]').classList.contains('active'));
        window.close();
    }

    // ---------- 6. 文件夹图标不受档位影响 ----------
    {
        const window = boot({ seed: SEED, settings: JSON.stringify({ iconMode: 'manual' }) });
        await wait(300);
        const folder = cardById(window, 'f1');
        check('文件夹仍是 fa-folder', /fas fa-folder/.test(folder.querySelector('i.url-icon').className));
        check('文件夹不渲染站点图标', !folder.querySelector('img.icon-favicon'));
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
        const window = boot({ seed: SEED, settings: JSON.stringify({ iconMode: 'auto' }) });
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
        check('手动图标优先于自动档（不再请求站点图标）',
            !!after.querySelector('i.url-icon') && !after.querySelector('img.icon-favicon'),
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

    // ---------- 10. 设置面板两档按钮 ----------
    {
        const window = boot({ seed: SEED });
        await wait(300);
        const doc = window.document;
        const group = doc.getElementById('iconModeGroup');
        check('设置面板只有自动 / 手选两档', !!group && group.querySelectorAll('button[data-icon-mode]').length === 2,
            group ? Array.from(group.querySelectorAll('button')).map((b) => b.dataset.iconMode).join(',') : 'no group');
        const manualBtn = () => group.querySelector('button[data-icon-mode="manual"]');
        const autoBtn = () => group.querySelector('button[data-icon-mode="auto"]');
        manualBtn().click();
        await wait(250);
        const saved = JSON.parse(window.localStorage.getItem('nav_settings') || '{}');
        check('切换档位写入 nav_settings.iconMode', saved.iconMode === 'manual', JSON.stringify(saved));
        check('切到手动档后不再渲染站点图标', !cardById(window, 'b1').querySelector('img.icon-favicon'));
        check('切换后按钮高亮跟随', manualBtn().classList.contains('active'));
        check('其他档位按钮不高亮', !autoBtn().classList.contains('active'));
        window.close();
    }

    // ---------- 10b. Chrome 默认地球图必须换成各自的内置图标 ----------
    {
        const window = boot({ seed: SEED, fakeCanvas: true });
        await wait(400);
        const doc = window.document;
        // 让 b1/b2 都「加载完成」且都是默认地球图（域名里带 noicon 走桩）
        doc.getElementById('urlList').querySelectorAll('img.icon-favicon').forEach((img) => {
            img.setAttribute('src', img.getAttribute('src').replace(/pageUrl=[^&]*/, 'pageUrl=https%3A%2F%2Fnoicon.example'));
            fireLoad(window, img);
        });
        await wait(600);
        const cards = Array.from(doc.querySelectorAll('#urlList .url-card')).filter((c) => c.dataset.id !== 'f1');
        const kinds = cards.map((c) => (c.querySelector('i.url-icon') ? 'fa' : 'img'));
        check('默认地球图被换成内置图标', kinds.every((k) => k === 'fa'), kinds.join(','));
        const classes = cards.map((c) => c.querySelector('i.url-icon').className.split(' ')[1]);
        check('换掉后的图标彼此不同（不再是一个样）', new Set(classes).size === classes.length, classes.join(','));
        check('不再残留 <img> 图标', doc.querySelectorAll('#urlList img.icon-favicon').length === 0);
        window.close();
    }

    // ---------- 10c. 真图标必须保留并显形 ----------
    {
        const window = boot({ seed: SEED, fakeCanvas: true });
        await wait(400);
        const doc = window.document;
        doc.getElementById('urlList').querySelectorAll('img.icon-favicon').forEach((img) => {
            img.setAttribute('src', img.getAttribute('src').replace(/pageUrl=[^&]*/, 'pageUrl=https%3A%2F%2Fwww.baidu.com'));
            fireLoad(window, img);
        });
        await wait(600);
        const img = doc.querySelector('#urlList .url-card[data-id="b1"] img.icon-favicon');
        check('真图标保留为 <img>', !!img);
        check('真图标被标记为可显示（不会被隐形）', !!(img && img.classList.contains('icon-favicon-ready')));
        window.close();
    }

    // ---------- 10d. 全透明空白图也回退 ----------
    {
        const window = boot({ seed: SEED, fakeCanvas: true });
        await wait(400);
        const doc = window.document;
        const img = doc.querySelector('#urlList .url-card[data-id="b2"] img.icon-favicon');
        img.setAttribute('src', img.getAttribute('src').replace(/pageUrl=[^&]*/, 'pageUrl=https%3A%2F%2Fblank.example'));
        fireLoad(window, img);
        await wait(600);
        const card = doc.querySelector('#urlList .url-card[data-id="b2"]');
        check('空白图回退内置图标', !card.querySelector('img.icon-favicon') && !!card.querySelector('i.url-icon'));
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

    // ---------- 12. 图标库：被占用的图标高亮显示，点一下释放并接管；「全部恢复」清空所有自定义 ----------
    {
        const window = boot({ seed: SEED });
        await wait(350);
        const doc = window.document;
        const getManual = () => JSON.parse(window.localStorage.getItem('manual_icon_map') || '{}');
        const lastToast = () => {
            const all = doc.querySelectorAll('.toast');
            return all.length ? all[all.length - 1].textContent : '';
        };
        const openPicker = async (id) => {
            cardById(window, id).dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
            await wait(120);
            Array.from(doc.querySelector('.custom-context-menu').querySelectorAll('button'))
                .find((b) => /选择图标|Pick icon/.test(b.textContent)).click();
            await wait(220);
            return doc.querySelector('.icon-picker-modal');
        };

        let picker = await openPicker('b1');
        let tiles = picker.querySelectorAll('.icon-picker-item');
        check('图标库完整 104 个', tiles.length === 104, String(tiles.length));
        check('没人占用时没有高亮项', picker.querySelectorAll('.icon-picker-item.in-use').length === 0);
        const pickedCls = tiles[0].dataset.iconClass;
        tiles[0].click();
        await wait(300);
        check('点选后写入手动层', getManual().b1 && getManual().b1.value === pickedCls, pickedCls);

        picker = await openPicker('b2');
        const allTiles = Array.from(picker.querySelectorAll('.icon-picker-item'));
        check('被别的卡片占用的图标仍显示在库里（104 个，不再隐藏）', allTiles.length === 104, String(allTiles.length));
        const inUseTiles = picker.querySelectorAll('.icon-picker-item.in-use');
        check('被占用的那个图标带 in-use 高亮', inUseTiles.length === 1, String(inUseTiles.length));
        const inUse = inUseTiles[0];
        check('高亮项就是被占用的那个图标', !!inUse && inUse.dataset.iconClass === pickedCls, inUse && inUse.dataset.iconClass);
        check('高亮项的 title 写明归属卡片', !!inUse && /百度一下/.test(inUse.title || ''), inUse && inUse.title);
        check('没有「已隐藏」提示条了', !picker.querySelector('#iconPickUsedNote'));

        const resetAllBtn = picker.querySelector('#iconPickResetAll');
        check('动作行有「全部恢复」按钮', !!resetAllBtn && /全部恢复|Reset all/.test(resetAllBtn.textContent), resetAllBtn && resetAllBtn.textContent);

        // 点高亮图标 → 原卡片释放（回自动）+ 当前卡片接管
        inUse.click();
        await wait(350);
        check('点高亮图标后原卡片的手动图标被释放', getManual().b1 === undefined, JSON.stringify(getManual()));
        check('点高亮图标后当前卡片接管该图标', getManual().b2 && getManual().b2.value === pickedCls, JSON.stringify(getManual().b2));
        check('提示里说明是从哪张卡释放的', /释放|Released/.test(lastToast()), lastToast().slice(0, 40));

        // 再给 b1 手动指定一个，然后「全部恢复」应把整层清空
        picker = await openPicker('b1');
        picker.querySelectorAll('.icon-picker-item')[1].click();
        await wait(300);
        check('手动层现在有两张卡片', Object.keys(getManual()).length === 2, JSON.stringify(Object.keys(getManual())));
        picker = await openPicker('b2');
        picker.querySelector('#iconPickResetAll').click();
        await wait(350);
        check('「全部恢复」把整层手动图标清空', Object.keys(getManual()).length === 0, JSON.stringify(getManual()));
        check('「全部恢复」给出提示', /自定义图标|icon/.test(lastToast()), lastToast().slice(0, 40));
        check('「全部恢复」后选择器已关闭', !doc.querySelector('.icon-picker-modal'));
        window.close();
    }

    // ---------- 13. 卡片被删后，它占的图标不再算占用（不高亮） ----------
    {
        const window = boot({ seed: SEED, manual: JSON.stringify({ gone: { type: 'fa', value: 'fas fa-rocket' } }) });
        await wait(350);
        const doc = window.document;
        cardById(window, 'b1').dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
        await wait(120);
        Array.from(doc.querySelector('.custom-context-menu').querySelectorAll('button'))
            .find((b) => /选择图标|Pick icon/.test(b.textContent)).click();
        await wait(220);
        const picker = doc.querySelector('.icon-picker-modal');
        const rocket = picker.querySelector('.icon-picker-item[data-icon-class="fas fa-rocket"]');
        check('已删除卡片留下的图标不显示为「在用」', !!rocket && !rocket.classList.contains('in-use'),
            rocket ? rocket.className : 'missing');
        check('图标库仍是 104 个', picker.querySelectorAll('.icon-picker-item').length === 104,
            String(picker.querySelectorAll('.icon-picker-item').length));
        window.close();
    }

    // ---------- 14. 同一 origin 的卡片只用一张站点图标，其余换成各自的内置图标 ----------
    {
        const SEED_SAME = JSON.stringify([
            { id: 's1', name: '纳思首页', url: 'https://nas.example/', type: 'bookmark' },
            { id: 's2', name: '网址收藏', url: 'https://nas.example/2', type: 'bookmark' },
            { id: 's3', name: '计划任务', url: 'https://nas.example/3', type: 'bookmark' },
            { id: 's4', name: '文件管理', url: 'https://nas.example:5000/', type: 'bookmark' },
            { id: 's5', name: '百度一下', url: 'https://www.baidu.com', type: 'bookmark' }
        ]);
        const window = boot({ seed: SEED_SAME });
        await wait(350);
        const doc = window.document;
        const hasImg = (id) => !!cardById(window, id).querySelector('img.icon-favicon');
        const builtinOf = (id) => {
            const i = cardById(window, id).querySelector('i.url-icon');
            return i ? i.className.replace(' url-icon', '').trim() : '';
        };
        check('同 origin 第一张卡保留站点图标', hasImg('s1'));
        check('同 origin 第二张卡改用内置图标', !hasImg('s2') && /fas fa-/.test(builtinOf('s2')), builtinOf('s2'));
        check('同 origin 第三张卡改用内置图标', !hasImg('s3') && /fas fa-/.test(builtinOf('s3')), builtinOf('s3'));
        check('重复卡片的内置图标彼此不同', builtinOf('s2') !== builtinOf('s3'),
            builtinOf('s2') + ' / ' + builtinOf('s3'));
        const tip = cardById(window, 's2').querySelector('i.url-icon').getAttribute('title') || '';
        check('替换后的图标带悬停说明', /站点图标|site icon/.test(tip), tip.slice(0, 30));
        check('同主机不同端口的应用仍保留各自站点图标（origin 含端口）', hasImg('s4'));
        check('其他 origin 不受影响', hasImg('s5'));

        // 手动指定 favicon 的卡片不参与去重（用户明确要这张）
        const manual = JSON.stringify({ s2: { type: 'favicon' } });
        const w2 = boot({ seed: SEED_SAME, manual: manual });
        await wait(350);
        check('手动指定「使用站点图标」时不再被去重', !!cardById(w2, 's2').querySelector('img.icon-favicon'));
        w2.close();
        window.close();
    }

    const passed = results.filter(Boolean).length;
    console.log('\n' + passed + '/' + results.length + ' passed');
    process.exit(passed === results.length ? 0 : 1);
})();
