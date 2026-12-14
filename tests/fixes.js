// 2.6.0 修复回归：保存失败提示、损坏数据保护、版本号来源、导入快照与撤回、键盘可达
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
    window.matchMedia = window.matchMedia || function() { return { matches: false, addListener() {}, removeListener() {} }; };
    if (options.seed) {
        window.localStorage.setItem('bookList', options.seed);
    }
    if (options.quotaFull) {
        // 模拟存储写满：setItem 抛 QuotaExceededError
        const origSet = window.localStorage.setItem.bind(window.localStorage);
        let allowSeed = true;
        window.localStorage.setItem = function(k, v) {
            if (allowSeed && k === 'bookList' && !window.__seeded) { window.__seeded = true; return origSet(k, v); }
            if (options.quotaFull && k === 'bookList') {
                const err = new window.Error('quota');
                err.name = 'QuotaExceededError';
                throw err;
            }
            return origSet(k, v);
        };
    }
    if (options.chromeMock) {
        window.__storageListeners = [];
        window.chrome = {
            runtime: { getManifest: function() { return { version: '9.9.9' }; } },
            storage: {
                local: {
                    set: function(obj, cb) { if (cb) cb(); },
                    get: function(keys, cb) { if (cb) cb({}); }
                },
                onChanged: {
                    addListener: function(fn) { window.__storageListeners.push(fn); }
                }
            }
        };
    }
    ['js/sortable.min.js', 'js/lang.js', 'js/main.js'].forEach(function(f) {
        let code = fs.readFileSync(path.join(DIR, f), 'utf8');
        if (f.endsWith('lang.js')) code = code.replace('const LANG_DATA', 'window.LANG_DATA');
        window.eval(code);
    });
    return window;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    // ---------- 1. 数据损坏：不能一保存就清空，必须留备份 ----------
    {
        const window = boot({ seed: '{这不是合法 JSON' });
        await wait(300);
        const doc = window.document;
        const backupKeys = Object.keys(window.localStorage).filter((k) => k.indexOf('bookList_corrupt_') === 0);
        check('损坏数据被另存为 bookList_corrupt_*', backupKeys.length === 1, backupKeys.join(','));
        const toasts = doc.getElementById('toastStack');
        const toastText = toasts ? toasts.textContent : '';
        check('启动时提示数据损坏', /解析失败|could not be parsed/.test(toastText),
            toastText.trim().slice(0, 40) || 'null');
        const raw = window.localStorage.getItem('bookList');
        check('损坏原文没有被空列表覆盖', raw === '{这不是合法 JSON', String(raw).slice(0, 20));
        window.close();
    }

    // ---------- 2. 保存失败要报错，而不是假成功 ----------
    {
        const window = boot({ seed: JSON.stringify([{ id: 'a', name: '百度', url: 'https://www.baidu.com', type: 'bookmark' }]) });
        await wait(250);
        const doc = window.document;
        // 让保存动作抛错：jsdom 的 localStorage 是 Proxy（给 setItem 赋值只会存成一条数据），
        // 所以改从 JSON.stringify 下手，模拟「写存储时异常」这条路径
        const origStringify = window.JSON.stringify;
        window.__breakSave = false;
        window.JSON.stringify = function() {
            if (window.__breakSave && arguments[0] && Array.isArray(arguments[0])) {
                throw new window.Error('QuotaExceededError');
            }
            return origStringify.apply(window.JSON, arguments);
        };
        window.__breakSave = true;
        doc.getElementById('ctrlAddBtn').click();
        await wait(150);
        doc.getElementById('addName').value = '新站点';
        doc.getElementById('addUrl').value = 'https://example.com';
        doc.getElementById('confirmAddBtn').click();
        await wait(200);
        const stack = doc.getElementById('toastStack');
        const toast = stack ? stack.textContent : '';
        check('保存失败时提示失败而不是添加成功',
            /保存失败|Save failed/.test(toast) && !/添加成功|Added/.test(toast), toast.trim().slice(0, 40) || 'null');
        const addModal = doc.getElementById('addModal');
        check('保存失败时弹窗不关闭（避免用户以为已保存）', addModal.style.display === 'flex', addModal.style.display);
        window.close();
    }

    // ---------- 3. 弹窗无障碍属性 + 卡片可聚焦 ----------
    {
        const window = boot();
        await wait(300);
        const doc = window.document;
        const modals = ['addModal', 'editModal', 'settingsModal', 'confirmModal', 'batchDeleteModal', 'aboutModal'];
        const bad = modals.filter((id) => {
            const el = doc.getElementById(id);
            return !el || el.getAttribute('role') !== 'dialog' || el.getAttribute('aria-modal') !== 'true';
        });
        check('所有弹窗都有 role=dialog + aria-modal', bad.length === 0, JSON.stringify(bad));
        const card = doc.querySelector('.url-card');
        check('卡片可 Tab 聚焦', !!card && card.tabIndex === 0 && card.getAttribute('role') === 'link');
        const slider = doc.getElementById('maxColumnsSlider');
        const label = doc.querySelector('label[for="maxColumnsSlider"]');
        check('滑块有 label[for] 关联', !!slider && !!label);
        window.close();
    }

    // ---------- 4. 键盘 Enter 能打开卡片 ----------
    {
        const window = boot({ seed: JSON.stringify([{ id: 'k1', name: '示例', url: 'https://example.com', type: 'bookmark' }]) });
        await wait(250);
        const doc = window.document;
        let opened = null;
        window.open = function(u) { opened = u; return null; };
        const card = doc.querySelector('.url-card');
        card.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await wait(100);
        check('卡片按 Enter 打开链接', opened === 'https://example.com', String(opened));
        window.close();
    }

    // ---------- 5. 导入快照 + 撤回导入 ----------
    {
        const window = boot({ seed: JSON.stringify([{ id: 'x1', name: '旧站点', url: 'https://old.com', type: 'bookmark' }]) });
        await wait(250);
        const doc = window.document;
        // 直接准备快照，模拟一次导入后的状态
        window.localStorage.setItem('bookList_preimport', JSON.stringify([{ id: 'x1', name: '旧站点', url: 'https://old.com', type: 'bookmark' }]));
        window.localStorage.setItem('bookList', JSON.stringify([{ id: 'n1', name: '导入来的', url: 'https://new.com', type: 'bookmark' }]));

        const undoBtn = doc.getElementById('settingsUndoImportBtn');
        check('设置里有「撤回导入」按钮', !!undoBtn);
        undoBtn.click();
        await wait(120);
        const confirmOk = doc.getElementById('confirmModalOkBtn');
        check('撤回导入先弹确认', doc.getElementById('confirmModal').style.display === 'flex');
        confirmOk.click();
        await wait(200);
        const list = JSON.parse(window.localStorage.getItem('bookList'));
        check('撤回导入恢复了导入前的数据', list.length === 1 && list[0].name === '旧站点', JSON.stringify(list.map(v => v.name)));

        // 再点一次：快照已用完/仍在，但至少不应崩溃
        window.localStorage.removeItem('bookList_preimport');
        undoBtn.click();
        await wait(120);
        const s2 = doc.getElementById('toastStack');
        const toast2 = s2 ? s2.textContent : '';
        check('没有快照时给出提示', /没有可撤回|No import snapshot/.test(toast2), toast2.trim().slice(0, 30) || 'null');
        window.close();
    }

    // ---------- 6. 多标签页同步：别的标签页写入后本页跟着更新，而不是互相覆盖 ----------
    {
        const seed = JSON.stringify([{ id: 's1', name: 'A', url: 'https://a.com', type: 'bookmark' }]);
        const window = boot({ seed: seed, chromeMock: true });
        await wait(300);
        const doc = window.document;
        const listeners = window.__storageListeners || [];
        check('注册了 chrome.storage.onChanged 监听', listeners.length === 1, String(listeners.length));

        const incoming = [{ id: 's2', name: '别的标签页加的', url: 'https://b.com', type: 'bookmark' }];
        listeners[0]({ bookList: { newValue: incoming } }, 'local');
        await wait(200);
        const stored = JSON.parse(window.localStorage.getItem('bookList'));
        check('收到变更后本地数据被同步', stored.length === 1 && stored[0].name === '别的标签页加的',
            JSON.stringify(stored.map((v) => v.name)));
        const names = Array.from(doc.querySelectorAll('.url-card .url-name')).map((el) => el.textContent);
        check('收到变更后界面自动刷新', names.length === 1 && names[0] === '别的标签页加的', JSON.stringify(names));
        window.close();
    }

    // ---------- 7. 界面版本号来自 manifest，而不是写死的常量 ----------
    {
        const window = boot({ chromeMock: true });
        await wait(300);
        const el = window.document.querySelector('[data-app-version]');
        check('界面版本号跟随 manifest', !!el && el.textContent === 'v9.9.9', el ? el.textContent : 'null');
        window.close();
    }

    console.log('\n合计: ' + results.filter(Boolean).length + '/' + results.length + ' 通过');
    process.exit(results.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error('测试脚本异常:', e); process.exit(1); });
