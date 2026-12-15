// 第二轮：popup / #settings / 镜像恢复 等边界场景
const fs = require('fs');
const path = require('path');
const DIR = path.resolve(__dirname, '..');
const { createSuite, mountPage } = require('./harness');
const suite = createSuite('popup-mirror');
const check = suite.check;

function loadPage(file, url, chromeMock, langOverride) {
    const errors = [];
    const mounted = mountPage({
        file: file,
        url: url,
        scripts: file === 'popup.html' ? ['js/popup.js'] : undefined,
        before: function(win) {
            if (chromeMock) win.chrome = chromeMock;
            win.open = function() {};
            win.addEventListener('error', function(e) { errors.push(e.message); });
        }
    });
    // 语言覆盖要在脚本跑完后写，下一次读配置时才生效
    if (langOverride) mounted.window.localStorage.setItem('nav_language', langOverride);
    return { dom: mounted.dom, window: mounted.window, errors: errors };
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

    suite.exit();
})();
