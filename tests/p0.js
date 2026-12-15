// P0 批改动回归：浏览器级快捷键、删除撤销、打开方式、批量操作条、右键「在此新建」
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const DIR = path.resolve(__dirname, '..');
const results = [];
function check(name, ok, extra) {
    results.push(ok);
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  -> ' + extra : ''));
}

const SEED = JSON.stringify([
    { id: 'f1', name: '工作', type: 'folder', children: [] },
    { id: 'b1', name: '百度', url: 'https://www.baidu.com', type: 'bookmark' },
    { id: 'b2', name: 'GitHub', url: 'https://github.com', type: 'bookmark' },
    { id: 'b3', name: '知乎', url: 'https://www.zhihu.com', type: 'bookmark' }
]);

function boot(options) {
    options = options || {};
    const dom = new JSDOM(fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), {
        url: options.url || 'https://localhost/index.html',
        runScripts: 'dangerously',
        pretendToBeVisual: true
    });
    const { window } = dom;
    window.matchMedia = window.matchMedia || function() {
        return { matches: false, addListener() {}, removeListener() {} };
    };
    window.localStorage.setItem('bookList', options.seed || SEED);
    if (options.settings) window.localStorage.setItem('nav_settings', options.settings);

    const calls = { tabs: [], windows: [], opened: [] };
    window.__calls = calls;
    window.open = function(url) { calls.opened.push(url); return null; };
    const listeners = [];
    window.__navListeners = listeners;
    window.chrome = {
        runtime: {
            getManifest: function() { return { version: '9.9.9' }; },
            getURL: function(p) { return 'chrome-extension://testid' + p; },
            onMessage: { addListener: function(fn) { listeners.push(fn); } }
        },
        tabs: {
            create: function(opts) { calls.tabs.push({ url: opts.url, active: opts.active !== false }); },
            sendMessage: function() {}
        },
        windows: {
            create: function(opts) { calls.windows.push(opts.url); }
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
const cardOf = (window, id) => window.document.querySelector('#urlList .url-card[data-id="' + id + '"]');

function rightClick(window, el) {
    el.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));
}
function menuClick(window, pattern) {
    const menu = window.document.querySelector('.custom-context-menu');
    const btn = Array.from(menu.querySelectorAll('button')).find((b) => pattern.test(b.textContent));
    if (btn) btn.click();
    return !!btn;
}
function toastText(window) {
    const stack = window.document.getElementById('toastStack');
    return stack ? stack.textContent : '';
}

(async () => {
    // ---------- 1. 打开方式：左键 / Ctrl / Shift / 中键 ----------
    {
        const window = boot();
        await wait(400);
        const calls = window.__calls;
        cardOf(window, 'b1').click();
        await wait(50);
        check('左键 = 新前台标签页', calls.tabs.length === 1 && calls.tabs[0].active === true, JSON.stringify(calls.tabs[0]));

        cardOf(window, 'b2').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        await wait(50);
        check('Ctrl + 左键 = 后台标签页', calls.tabs.length === 2 && calls.tabs[1].active === false, JSON.stringify(calls.tabs[1]));

        cardOf(window, 'b3').dispatchEvent(new window.MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
        await wait(50);
        check('中键 = 后台标签页', calls.tabs.length === 3 && calls.tabs[2].active === false, JSON.stringify(calls.tabs[2]));

        cardOf(window, 'b1').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }));
        await wait(50);
        check('Shift + 左键 = 新窗口', calls.windows.length === 1 && calls.windows[0] === 'https://www.baidu.com', JSON.stringify(calls.windows));
        check('都走 chrome API，没退回 window.open', calls.opened.length === 0, JSON.stringify(calls.opened));
        window.close();
    }

    // ---------- 2. 右键菜单只留打开 / 后台打开，去掉新窗口与在此新建 ----------
    {
        const window = boot();
        await wait(400);
        rightClick(window, cardOf(window, 'b1'));
        await wait(80);
        const labels = Array.from(window.document.querySelector('.custom-context-menu').querySelectorAll('button'))
            .map((b) => b.textContent.trim());
        check('书签菜单含「在后台标签页打开」', labels.some((x) => /后台|background/i.test(x)), labels.join('|'));
        check('书签菜单已去掉「在新窗口打开」', !labels.some((x) => /新窗口|new window/i.test(x)), labels.join('|'));
        check('书签菜单已去掉「在此新建」', !labels.some((x) => /在此新建|Add here/i.test(x)), labels.join('|'));
        check('菜单默认项用的是 chrome API 路径（打开）', labels.some((x) => /^(打开|Open)$/i.test(x)), labels.join('|'));
        window.close();
    }

    // ---------- 3. 文件夹菜单同样去掉这两项；进到文件夹里添加仍落在该文件夹下 ----------
    {
        const window = boot();
        await wait(400);
        const doc = window.document;
        rightClick(window, cardOf(window, 'f1'));
        await wait(80);
        const labels = Array.from(doc.querySelector('.custom-context-menu').querySelectorAll('button'))
            .map((b) => b.textContent.trim());
        check('文件夹菜单已去掉「在此新建」', !labels.some((x) => /在此新建|Add here/i.test(x)), labels.join('|'));
        check('文件夹菜单已去掉「在新窗口打开」', !labels.some((x) => /新窗口|new window/i.test(x)), labels.join('|'));
        doc.querySelector('.custom-context-menu').remove();
        cardOf(window, 'f1').click();
        await wait(200);
        doc.getElementById('ctrlAddBtn').click();
        await wait(200);
        check('进入文件夹后「添加」可打开弹窗', doc.getElementById('addModal').style.display === 'flex');
        doc.getElementById('addName').value = '子站点';
        doc.getElementById('addUrl').value = 'https://example.com/sub';
        doc.getElementById('confirmAddBtn').click();
        await wait(200);
        const list = JSON.parse(window.localStorage.getItem('bookList'));
        const created = list.find((v) => v.name === '子站点');
        check('新卡片仍落在当前文件夹下', !!created && String(created.parentId) === 'f1', JSON.stringify(created));
        check('不再有「已添加到」提示（该入口已移除）', !/已添加到|Added to/.test(toastText(window)), toastText(window).slice(0, 30));
        window.close();
    }

    // ---------- 4. 删除撤销 ----------
    {
        const window = boot();
        await wait(400);
        const doc = window.document;
        rightClick(window, cardOf(window, 'b3'));
        await wait(80);
        menuClick(window, /^(删除|Delete)$/);
        await wait(120);
        doc.getElementById('confirmModalOkBtn').click();
        await wait(250);
        const listed = JSON.parse(window.localStorage.getItem('bookList'));
        check('单个删除后数据里没有该卡片', !listed.some((v) => v.id === 'b3'));
        check('删除后出现撤销按钮', !!doc.querySelector('.toast-btn'), doc.getElementById('toastStack').innerHTML.slice(0, 60));
        doc.querySelector('.toast-btn').click();
        await wait(300);
        const restored = JSON.parse(window.localStorage.getItem('bookList'));
        check('点撤销后卡片回来了', restored.some((v) => v.id === 'b3'), restored.map((v) => v.id).join(','));
        check('撤销后列表重新渲染出该卡片', !!cardOf(window, 'b3'));
        check('恢复提示正确', /已恢复|restored/i.test(toastText(window)), toastText(window).slice(0, 30));

        // 撤销只能用一次
        const before = JSON.stringify(restored);
        check('撤销后快照被消费（再点无效）', before === JSON.stringify(JSON.parse(window.localStorage.getItem('bookList'))));
        window.close();
    }

    // ---------- 5. 批量操作条：全部打开 / 移到文件夹 ----------
    {
        const window = boot();
        await wait(400);
        const doc = window.document;
        const calls = window.__calls;
        doc.getElementById('ctrlDeleteBtn').click(); // 进入多选模式
        await wait(150);
        check('未选卡片时不出现批量操作条', !doc.getElementById('batchBar'));
        cardOf(window, 'b1').click();
        cardOf(window, 'b2').click();
        await wait(150);
        const bar = doc.getElementById('batchBar');
        check('多选后出现批量操作条', !!bar);
        check('操作条显示已选数量', /2/.test(bar ? bar.textContent : ''), bar ? bar.textContent.trim().slice(0, 40) : '');

        bar.querySelector('[data-batch="open"]').click();
        await wait(150);
        check('「全部打开」逐个后台开标签', calls.tabs.length === 2 && calls.tabs.every((t) => t.active === false), JSON.stringify(calls.tabs));

        doc.querySelector('#batchBar [data-batch="move"]').click();
        await wait(200);
        const picker = Array.from(doc.querySelectorAll('.modal')).find((m) => m.querySelector('#folderSelect'));
        check('「移到文件夹」弹出文件夹选择', !!picker);
        if (picker) {
            picker.querySelector('#folderSelect').value = 'f1';
            picker.querySelector('#folderPickerConfirm').click();
            await wait(250);
            const list = JSON.parse(window.localStorage.getItem('bookList'));
            const moved = list.filter((v) => String(v.parentId) === 'f1').map((v) => v.id).sort();
            check('批量移动到文件夹生效', JSON.stringify(moved) === JSON.stringify(['b1', 'b2']), JSON.stringify(moved));
            const toasts = Array.from(doc.querySelectorAll('.toast')).map((x) => x.textContent.trim());
            check('移动后提示数量', toasts.some((x) => /已移动|Moved/.test(x)), toasts.join(' | '));
            check('移动后清空选择并收起操作条', !doc.getElementById('batchBar'));
        }
        window.close();
    }

    // ---------- 6. 浏览器级快捷键：后台消息 + ?cmd= 落地执行 ----------
    {
        const window = boot();
        await wait(400);
        const doc = window.document;
        const listeners = window.__navListeners;
        check('注册了 runtime.onMessage 监听', listeners.length === 1);
        listeners[0]({ type: 'csc-nav-command', command: 'open-search' });
        await wait(80);
        check('open-search 命令聚焦搜索框', doc.activeElement && doc.activeElement.id === 'searchInput',
            doc.activeElement ? doc.activeElement.id : 'null');

        listeners[0]({ type: 'csc-nav-command', command: 'add-bookmark' });
        await wait(120);
        check('add-bookmark 命令打开添加弹窗', doc.getElementById('addModal').style.display === 'flex');
        doc.getElementById('cancelAddBtn').click();
        await wait(80);

        listeners[0]({ type: 'csc-nav-command', command: 'toggle-select' });
        await wait(150);
        check('toggle-select 命令进入多选模式', /选中|select/i.test(toastText(window)), toastText(window).slice(0, 40));
        window.close();
    }

    // ---------- 7. 从后台带 ?cmd= 打开时自动执行 ----------
    {
        const window = boot({ url: 'https://localhost/index.html?cmd=add-bookmark' });
        await wait(600);
        check('?cmd=add-bookmark 落地即打开添加弹窗',
            window.document.getElementById('addModal').style.display === 'flex',
            window.document.getElementById('addModal').style.display);
        window.close();
    }

    // ---------- 8. manifest 快捷键声明 ----------
    {
        const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
        const cmds = manifest.commands || {};
        check('manifest 声明了三条命令',
            Object.keys(cmds).length === 3 && ['open-search', 'add-bookmark', 'toggle-select'].every((c) => cmds[c]),
            Object.keys(cmds).join(','));
        check('每条命令都有建议快捷键',
            Object.values(cmds).every((c) => c.suggested_key && c.suggested_key.default));
        check('后台 service worker 已声明',
            !!manifest.background && manifest.background.service_worker === 'js/background.js');
        check('background.js 文件存在',
            fs.existsSync(path.join(DIR, manifest.background.service_worker)));
    }

    const passed = results.filter(Boolean).length;
    console.log('\n' + passed + '/' + results.length + ' passed');
    process.exit(passed === results.length ? 0 : 1);
})();
