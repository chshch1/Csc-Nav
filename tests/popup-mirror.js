// 第二轮：popup / #settings / 镜像恢复 等边界场景
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const DIR = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
function check(name, ok, extra) {
    ok ? pass++ : fail++;
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  -> ' + extra : ''));
}

function loadPage(file, url, chromeMock, langOverride) {
    const html = fs.readFileSync(path.join(DIR, file), 'utf8');
    const dom = new JSDOM(html, { url: url, runScripts: 'dangerously', pretendToBeVisual: true });
    const { window } = dom;
    if (chromeMock) window.chrome = chromeMock;
    window.matchMedia = window.matchMedia || function() { return { matches: false, addListener() {}, removeListener() {} }; };
    window.open = function() {};
    const scripts = file === 'popup.html' ? ['js/popup.js'] : ['js/sortable.min.js', 'js/lang.js', 'js/main.js'];
    const errors = [];
    window.addEventListener('error', e => errors.push(e.message));
    scripts.forEach(function(f) {
        let code = fs.readFileSync(path.join(DIR, f), 'utf8');
        if (f.endsWith('lang.js')) code = code.replace('const LANG_DATA', 'window.LANG_DATA');
        window.eval(code);
    });
    if (langOverride) window.localStorage.setItem('nav_language', langOverride);
    return { dom, window, errors };
}

(async () => {
    // 1. #settings 直达
    {
        const { window, errors } = loadPage('index.html', 'https://localhost/index.html#settings');
        await new Promise(r => setTimeout(r, 300));
        check('#settings 直达设置弹窗', window.document.getElementById('settingsModal').style.display === 'flex');
        check('#settings 场景无脚本错误', errors.length === 0, errors.join(' | '));
        window.close();
    }

    // 2. localStorage 为空时从 chrome.storage.local 镜像恢复
    {
        const mockItems = [
            { id: '1', name: '镜像目录', type: 'folder' },
            { id: '2', name: '镜像书签', type: 'bookmark', url: 'https://a.example', domain: 'a.example' },
            { id: '3', name: '子项', type: 'bookmark', url: 'https://b.example', domain: 'b.example', parentId: '1' }
        ];
        const chromeMock = {
            storage: { local: {
                get(keys, cb) { cb(keys === null ? { bookList: mockItems } : { bookList: mockItems }); },
                set() {}
            } }
        };
        const { window, errors } = loadPage('index.html', 'https://localhost/index.html', chromeMock);
        await new Promise(r => setTimeout(r, 400));
        const cards = window.document.querySelectorAll('#urlList .url-card').length;
        check('localStorage 为空时从扩展存储镜像恢复（根目录 2 项）', cards === 2, '实际 ' + cards);
        check('镜像恢复后统计总数为 3', window.document.getElementById('statTotal').textContent === '3',
            'statTotal=' + window.document.getElementById('statTotal').textContent);
        check('镜像恢复场景无脚本错误', errors.length === 0, errors.join(' | '));
        window.close();
    }

    // 4. popup.html
    {
        const chromeMock = {
            runtime: { getURL: p => 'chrome-extension://test/' + p },
            tabs: { create() {} },
            storage: { local: { get(k, cb) { cb({}); } } }
        };
        const { window, errors } = loadPage('popup.html', 'https://localhost/popup.html', chromeMock);
        window.localStorage.setItem('bookList', JSON.stringify([
            { id: '1', name: 'a', type: 'bookmark', url: 'https://a.com' },
            { id: '2', name: 'b', type: 'folder' }
        ]));
        window.eval(fs.readFileSync(path.join(DIR, 'js/popup.js'), 'utf8'));
        await new Promise(r => setTimeout(r, 200));
        const total = window.document.getElementById('statTotal').textContent;
        const folders = window.document.getElementById('statFolders').textContent;
        const marks = window.document.getElementById('statBookmarks').textContent;
        check('popup 统计正确（2 / 1 / 1）', total === '2' && folders === '1' && marks === '1', total + '/' + marks + '/' + folders);
        check('popup 无脚本错误', errors.length === 0, errors.join(' | '));
        window.close();
    }

    console.log('\n合计: ' + pass + '/' + (pass + fail) + ' 通过');
    if (fail) process.exitCode = 1;
})();
