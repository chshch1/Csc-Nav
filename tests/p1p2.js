// P1-3~6 / P2-3·4·6 批改动回归：
// 排序档位与时间戳、搜索升级（前缀优先 / 拼音首字母 / 百度兜底）、WebDAV 版本化、
// 亮色与跟随系统主题、搜索框 combobox 语义、Toast aria-live、文件夹「打开全部」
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
    { id: 'f1', name: '工作', type: 'folder' },
    { id: 'b1', name: '百度', url: 'https://www.baidu.com', type: 'bookmark' },
    { id: 'b2', name: 'GitHub', url: 'https://github.com', type: 'bookmark' },
    { id: 'b3', name: '化学工业', url: 'https://www.cncec.cn', type: 'bookmark' }
]);

function boot(options) {
    options = options || {};
    const dom = new JSDOM(fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), {
        url: 'https://localhost/index.html',
        runScripts: 'dangerously',
        pretendToBeVisual: true
    });
    const { window } = dom;
    window.matchMedia = function(query) {
        const matches = !!(options.prefersLight && /prefers-color-scheme:\s*light/.test(query));
        return {
            matches: matches,
            media: query,
            addListener: function() {},
            removeListener: function() {},
            addEventListener: function() {},
            removeEventListener: function() {}
        };
    };
    window.localStorage.setItem('bookList', options.seed || SEED);
    if (options.settings) window.localStorage.setItem('nav_settings', JSON.stringify(options.settings));
    if (options.lang) window.localStorage.setItem('nav_language', options.lang);

    const calls = { tabs: [], windows: [], opened: [] };
    window.__calls = calls;
    window.open = function(url) { calls.opened.push(url); return null; };
    window.chrome = {
        runtime: {
            getManifest: function() { return { version: '9.9.9' }; },
            getURL: function(p) { return 'chrome-extension://testid' + p; },
            onMessage: { addListener: function() {} }
        },
        tabs: {
            create: function(opts) { calls.tabs.push({ url: opts.url, active: opts.active !== false }); },
            sendMessage: function() {}
        },
        windows: { create: function(opts) { calls.windows.push(opts.url); } },
        storage: {
            local: { set: function(o, cb) { if (cb) cb(); }, get: function(k, cb) { if (cb) cb({}); } },
            onChanged: { addListener: function() {} }
        }
    };

    ['js/sortable.min.js', 'js/pinyin.js', 'js/lang.js', 'js/main.js'].forEach(function(f) {
        let code = fs.readFileSync(path.join(DIR, f), 'utf8');
        if (f.endsWith('lang.js')) code = code.replace('const LANG_DATA', 'window.LANG_DATA');
        window.eval(code);
    });
    return window;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cardOf = (window, id) => window.document.querySelector('#urlList .url-card[data-id="' + id + '"]');
const cardOrder = (window) => Array.from(window.document.querySelectorAll('#urlList .url-card')).map((c) => c.dataset.id);
const stored = (window) => JSON.parse(window.localStorage.getItem('bookList'));
const toastText = (window) => {
    const stack = window.document.getElementById('toastStack');
    return stack ? stack.textContent : '';
};
function rightClick(window, el) {
    el.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));
}
function menuClick(window, pattern) {
    const menu = window.document.querySelector('.custom-context-menu');
    if (!menu) return false;
    const btn = Array.from(menu.querySelectorAll('button')).find((b) => pattern.test(b.textContent));
    if (btn) btn.click();
    return !!btn;
}
function openSettings(window) {
    window.document.getElementById('settingsBtn').click();
}

(async () => {
    // ---------- 1. 时间戳补全 ----------
    {
        const window = boot();
        await wait(400);
        const list = stored(window);
        check('老数据启动后补出 createdAt', list.every((v) => typeof v.createdAt === 'number' && v.createdAt > 0),
            list.map((v) => v.id + ':' + v.createdAt).join(' '));
        const ordered = list.slice().sort((a, b) => a.createdAt - b.createdAt).map((v) => v.id);
        check('补出的创建时间保持原有顺序', JSON.stringify(ordered) === JSON.stringify(['f1', 'b1', 'b2', 'b3']), ordered.join(','));
        window.close();
    }

    // ---------- 2. 排序档位 ----------
    {
        const window = boot({ lang: 'zh' });
        await wait(400);
        const doc = window.document;
        openSettings(window);
        await wait(150);
        const sortBtns = doc.querySelectorAll('#sortModeGroup button[data-sort-mode]');
        check('设置里出现 4 个排序档位', sortBtns.length === 4, Array.from(sortBtns).map((b) => b.dataset.sortMode).join(','));
        check('默认档位是「手动」', doc.querySelector('#sortModeGroup button.active').dataset.sortMode === 'manual');
        check('手动档不锁拖拽', !doc.getElementById('urlList').classList.contains('sort-locked'));

        doc.querySelector('#sortModeGroup button[data-sort-mode="name"]').click();
        await wait(200);
        check('切到「名称」档后写进设置', JSON.parse(window.localStorage.getItem('nav_settings')).sortMode === 'name');
        // 中文界面按拼音排序：百度(b) → 化学工业(h) → GitHub（拉丁字母在汉字的后面）
        check('名称档按拼音序排列（文件夹在前）',
            JSON.stringify(cardOrder(window)) === JSON.stringify(['f1', 'b1', 'b3', 'b2']), cardOrder(window).join(','));
        check('非手动档锁定拖拽', doc.getElementById('urlList').classList.contains('sort-locked'));

        doc.querySelector('#sortModeGroup button[data-sort-mode="created"]').click();
        await wait(200);
        check('创建时间档顺序与时间戳一致', JSON.stringify(cardOrder(window)) === JSON.stringify(['f1', 'b1', 'b2', 'b3']), cardOrder(window).join(','));
        window.close();
    }

    // ---------- 3. 最近使用档 + 打开记录时间 ----------
    {
        const window = boot({ seed: JSON.stringify([
            { id: 'b1', name: 'Alpha', url: 'https://a.example.com', type: 'bookmark' },
            { id: 'b2', name: 'Beta', url: 'https://b.example.com', type: 'bookmark' },
            { id: 'b3', name: 'Gamma', url: 'https://c.example.com', type: 'bookmark' }
        ]) });
        await wait(400);
        const doc = window.document;
        doc.getElementById('urlList').querySelector('.url-card[data-id="b3"]').click();
        await wait(200);
        const used = stored(window).find((v) => v.id === 'b3');
        check('打开卡片会记录 lastUsedAt', typeof used.lastUsedAt === 'number' && used.lastUsedAt > 0, String(used && used.lastUsedAt));

        openSettings(window);
        await wait(120);
        doc.querySelector('#sortModeGroup button[data-sort-mode="recent"]').click();
        await wait(200);
        check('最近使用档把刚打开的排最前', cardOrder(window)[0] === 'b3', cardOrder(window).join(','));
        window.close();
    }

    // ---------- 4. 搜索：前缀优先 / 拼音首字母 / 百度兜底 ----------
    {
        const window = boot({ seed: JSON.stringify([
            { id: 'b1', name: 'MyGit', url: 'https://my.example.com', type: 'bookmark' },
            { id: 'b2', name: 'GitHub', url: 'https://github.com', type: 'bookmark' },
            { id: 'b3', name: '化学工业', url: 'https://www.cncec.cn', type: 'bookmark' }
        ]) });
        await wait(400);
        const doc = window.document;
        const input = doc.getElementById('searchInput');

        input.value = 'git';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        await wait(400);
        const rows = Array.from(doc.querySelectorAll('#searchSuggestions .suggestion-item'));
        check('前缀命中的 GitHub 排在包含命中的 MyGit 前面',
            rows.length > 0 && /GitHub/.test(rows[0].textContent), rows.map((r) => r.textContent.trim()).join(' || ').slice(0, 80));
        check('下拉底部有「用百度搜索」兜底行',
            !!doc.querySelector('#searchSuggestions .suggestion-engine'), doc.querySelector('#searchSuggestions').textContent.slice(0, 60));

        input.value = 'hxgy';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        await wait(400);
        const pyRow = Array.from(doc.querySelectorAll('#searchSuggestions .suggestion-item'))
            .find((r) => /化学工业/.test(r.textContent));
        check('拼音首字母 hxgy 能命中「化学工业」', !!pyRow);

        input.value = 'zzzznotfound';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        await wait(400);
        check('本地无结果时仍给出搜索引擎入口',
            !!doc.querySelector('#searchSuggestions .suggestion-engine'), doc.getElementById('searchSuggestions').textContent.slice(0, 40));
        window.close();
    }

    // ---------- 5. combobox 语义与键盘导航 ----------
    {
        const window = boot();
        await wait(400);
        const doc = window.document;
        const input = doc.getElementById('searchInput');
        check('搜索框声明 combobox 语义',
            input.getAttribute('role') === 'combobox' && input.getAttribute('aria-autocomplete') === 'list' &&
            input.getAttribute('aria-controls') === 'searchSuggestions' && input.getAttribute('aria-haspopup') === 'listbox',
            [input.getAttribute('role'), input.getAttribute('aria-autocomplete'), input.getAttribute('aria-controls')].join('|'));
        check('下拉开合与 aria-expanded 同步（初始收起）', input.getAttribute('aria-expanded') === 'false');
        check('建议容器是 listbox', doc.getElementById('searchSuggestions').getAttribute('role') === 'listbox');

        input.value = '百度';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        await wait(400);
        check('下拉打开后 aria-expanded = true', input.getAttribute('aria-expanded') === 'true');
        const options = Array.from(doc.querySelectorAll('#searchSuggestions .suggestion-item'));
        check('每行建议都是 option 且有 id', options.length > 0 && options.every((o) => o.getAttribute('role') === 'option' && /^sugg-/.test(o.id)),
            options.map((o) => o.id).join(','));

        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        await wait(60);
        const firstId = options[0] && options[0].id;
        check('方向键下移会设置 aria-activedescendant', input.getAttribute('aria-activedescendant') === firstId,
            input.getAttribute('aria-activedescendant') + ' / ' + firstId);
        check('高亮项带 aria-selected', options[0].getAttribute('aria-selected') === 'true');

        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await wait(80);
        check('Esc 收起下拉并清掉 aria-expanded / activedescendant',
            input.getAttribute('aria-expanded') === 'false' && !input.hasAttribute('aria-activedescendant'));
        window.close();
    }

    // ---------- 6. Toast aria-live ----------
    {
        const window = boot();
        await wait(400);
        const doc = window.document;
        doc.getElementById('searchBtn').click(); // 空关键词 → 错误提示
        await wait(120);
        const stack = doc.getElementById('toastStack');
        check('Toast 容器 role=status / aria-live=polite',
            stack.getAttribute('role') === 'status' && stack.getAttribute('aria-live') === 'polite',
            stack.getAttribute('role') + '/' + stack.getAttribute('aria-live'));
        const errToast = stack.querySelector('.toast-error');
        check('错误 Toast 用 role=alert + assertive',
            !!errToast && errToast.getAttribute('role') === 'alert' && errToast.getAttribute('aria-live') === 'assertive',
            errToast ? errToast.getAttribute('role') + '/' + errToast.getAttribute('aria-live') : 'no error toast');

        // 普通提示
        doc.getElementById('urlList').querySelector('.url-card[data-id="b1"]').click();
        doc.getElementById('searchInput').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        window.close();
    }

    // ---------- 7. 主题：亮色 / 跟随系统 ----------
    {
        const window = boot({ settings: { theme: 'light' } });
        await wait(400);
        const doc = window.document;
        check('亮色设置落到 data-theme', doc.documentElement.getAttribute('data-theme') === 'light',
            String(doc.documentElement.getAttribute('data-theme')));
        check('亮色设置给 body 加 theme-light', doc.body.classList.contains('theme-light'));

        openSettings(window);
        await wait(150);
        check('主题按钮共 3 档', doc.querySelectorAll('#themeGroup button[data-theme-mode]').length === 3);
        check('当前档位高亮为「亮色」', doc.querySelector('#themeGroup button.active').dataset.themeMode === 'light');

        doc.querySelector('#themeGroup button[data-theme-mode="dark"]').click();
        await wait(150);
        check('切回深色后 data-theme=dark', doc.documentElement.getAttribute('data-theme') === 'dark' &&
            !doc.body.classList.contains('theme-light'));

        doc.querySelector('#themeGroup button[data-theme-mode="auto"]').click();
        await wait(150);
        check('跟随系统（系统深色）落到 dark', doc.documentElement.getAttribute('data-theme') === 'dark');
        window.close();
    }
    {
        const window = boot({ settings: { theme: 'auto' }, prefersLight: true });
        await wait(400);
        check('跟随系统（系统浅色）落到 light', window.document.documentElement.getAttribute('data-theme') === 'light',
            String(window.document.documentElement.getAttribute('data-theme')));
        window.close();
    }

    // ---------- 8. WebDAV 版本化 ----------
    {
        const window = boot();
        await wait(400);
        const doc = window.document;
        const log = { puts: [], deletes: [], gets: [] };
        window.__davLog = log;
        window.fetch = async function(url, opts) {
            opts = opts || {};
            const method = (opts.method || 'GET').toUpperCase();
            if (method === 'PROPFIND') {
                if (/versions/.test(url)) {
                    const names = ['lingdong_nav_20261201-090000.json', 'lingdong_nav_20261210-101500.json'];
                    const body = '<?xml version="1.0"?><d:multistatus xmlns:d="DAV:">' +
                        names.map((n) => '<d:response><d:href>/dav/Lingdong/versions/' + n + '</d:href><d:propstat><d:prop>' +
                            '<d:getlastmodified>Mon, 01 Dec 2026 09:00:00 GMT</d:getlastmodified>' +
                            '<d:getcontentlength>1234</d:getcontentlength></d:prop></d:propstat></d:response>').join('') +
                        '</d:multistatus>';
                    return { ok: true, status: 207, text: async () => body };
                }
                return { ok: true, status: 207, text: async () => '<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"/>' };
            }
            if (method === 'MKCOL') return { ok: true, status: 201 };
            if (method === 'PUT') {
                log.puts.push(url);
                return { ok: true, status: 201 };
            }
            if (method === 'DELETE') {
                log.deletes.push(url);
                return { ok: true, status: 204 };
            }
            if (method === 'GET') {
                log.gets.push(url);
                return { ok: true, status: 200, json: async () => ({ version: '0.4.0', timestamp: '2026-12-01T09:00:00Z', data: [{ id: 'x1', name: '旧版卡片', type: 'bookmark', url: 'https://old.example.com' }] }) };
            }
            return { ok: false, status: 500 };
        };

        window.localStorage.setItem('webdav_settings', JSON.stringify({ username: 'u@example.com', password: 'pwd' }));
        openSettings(window);
        await wait(150);
        doc.getElementById('webdavBackupBtn').click();
        await wait(900);
        const versionPuts = log.puts.filter((u) => /versions\/lingdong_nav_\d{8}-\d{6}\.json/.test(u));
        check('备份时额外归档一份带时间戳的版本', versionPuts.length === 1, log.puts.join(' | '));

        doc.getElementById('webdavVersionsBtn').click();
        await wait(700);
        const picker = doc.querySelector('.version-picker-modal');
        check('点「历史版本」弹出选择器', !!picker);
        const rows = picker ? Array.from(picker.querySelectorAll('.version-item')) : [];
        check('选择器里列出远端版本（新→旧）', rows.length === 2 && /2026\/12\/10|12\/10/.test(rows[0].textContent),
            rows.map((r) => r.textContent.trim()).join(' || '));
        check('最新一份带「最新」标记', rows.length > 0 && !!rows[0].querySelector('.version-latest'));

        if (rows.length) {
            rows[1].click();
            await wait(500);
            check('点某个版本会下载对应文件', log.gets.some((u) => /versions\/lingdong_nav_20261201-090000\.json/.test(u)), log.gets.join(' | '));
            check('下载后弹出恢复确认', doc.getElementById('confirmModal').style.display === 'flex' ||
                /恢复|restore/i.test(doc.getElementById('confirmModal').textContent),
                doc.getElementById('confirmModal').textContent.slice(0, 40));
        }
        window.close();
    }

    // ---------- 9. 文件夹「打开全部」 ----------
    {
        const window = boot({ seed: JSON.stringify([
            { id: 'f1', name: '工作', type: 'folder' },
            { id: 'c1', name: '子站点1', url: 'https://one.example.com', type: 'bookmark', parentId: 'f1' },
            { id: 'c2', name: '子站点2', url: 'https://two.example.com', type: 'bookmark', parentId: 'f1' },
            { id: 'f2', name: '空目录', type: 'folder', parentId: 'f1' }
        ]) });
        await wait(400);
        const calls = window.__calls;
        rightClick(window, cardOf(window, 'f1'));
        await wait(100);
        check('文件夹右键菜单含「打开全部」', menuClick(window, /打开全部|Open all/i));
        await wait(200);
        check('打开全部把子项逐个丢到后台标签页',
            calls.tabs.length === 2 && calls.tabs.every((t) => t.active === false), JSON.stringify(calls.tabs));
        check('只开一层（不含子文件夹）', !calls.tabs.some((t) => /two|one/.test(t.url) === false));
        check('提示已打开数量', /2/.test(toastText(window)), toastText(window).slice(0, 30));

        rightClick(window, cardOf(window, 'f1')); // 再次右键（菜单已关）
        await wait(80);
        window.close();
    }
    {
        // 空文件夹 / 文件夹内空白处菜单
        const window = boot({ seed: JSON.stringify([
            { id: 'f1', name: '空目录', type: 'folder' }
        ]) });
        await wait(400);
        const doc = window.document;
        rightClick(window, cardOf(window, 'f1'));
        await wait(100);
        menuClick(window, /打开全部|Open all/i);
        await wait(150);
        check('空文件夹点打开全部给出提示', /还没有|no link/i.test(toastText(window)), toastText(window).slice(0, 40));
        window.close();
    }

    const failed = results.filter((ok) => !ok).length;
    console.log('\n' + (results.length - failed) + '/' + results.length + ' passed');
    if (failed) process.exit(1);
})();
