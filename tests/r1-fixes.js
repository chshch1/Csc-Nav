// 本轮回修回归：搜索态跟随、动态弹窗 ESC、镜像逐键恢复、裸域名补全
const { createSuite, mountPage } = require('./harness');
const suite = createSuite('r1-fixes');
const check = suite.check;

const SEED = [
    { id: 'f1', name: '搜索文件夹', type: 'folder' },
    { id: 'b1', name: '测试站点一', url: 'https://one.example.com', type: 'bookmark' },
    { id: 'b2', name: '测试站点二', url: 'https://two.example.com', type: 'bookmark' },
    { id: 'b3', name: '音乐台', url: 'https://music.example.com', type: 'bookmark' },
    { id: 'b4', name: '新闻台', url: 'https://news.example.com', type: 'bookmark' }
];

function boot(opts) {
    opts = opts || {};
    return mountPage({
        before: function(window) {
            if (opts.storageMock) {
                window.chrome = {
                    runtime: { getURL: function(p) { return 'chrome-extension://test/' + p; }, getManifest: function() { return { version: '0.1.0' }; } },
                    storage: {
                        local: {
                            get: function(keys, cb) { cb(opts.storageMock); },
                            set: function(obj, cb) { if (cb) cb(); }
                        },
                        onChanged: { addListener: function() {} }
                    },
                    tabs: { create: function() {}, update: function() {} }
                };
            }
            if (opts.before) opts.before(window);
        },
        seeds: {
            bookList: JSON.stringify(opts.seed || SEED),
            nav_settings: opts.settings ? JSON.stringify(opts.settings) : undefined
        }
    }).window;
}

const wait = function(ms) { return new Promise(function(r) { setTimeout(r, ms); }); };

(async () => {
    // ---------- 1. 搜索态：边打字边搜，统计与重绘都要跟着搜索走 ----------
    {
        const window = boot();
        await wait(500);
        const doc = window.document;
        const cards = function() { return doc.querySelectorAll('#urlList .url-card').length; };
        const input = doc.getElementById('searchInput');
        input.value = '测试';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        await wait(500);
        check('打字即搜命中 2 张卡', cards() === 2, '实际 ' + cards());
        check('搜索结果同步到「当前」统计（不再是全量）',
            doc.getElementById('statCurrentCount').textContent === '2',
            'statCurrentCount=' + doc.getElementById('statCurrentCount').textContent);

        // 搜索态下改图标：以前这里 refreshList() 无参 → 网格退回全部，输入框却还留着关键词
        const card = doc.querySelector('#urlList .url-card[data-id="b1"]');
        card.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
        await wait(150);
        const menuBtn = Array.from(doc.querySelector('.custom-context-menu').querySelectorAll('button'))
            .find(function(b) { return /选择图标|Pick icon/.test(b.textContent); });
        if (menuBtn) menuBtn.click();
        await wait(250);
        const tiles = doc.querySelectorAll('.icon-picker-modal .icon-picker-item');
        if (tiles.length) tiles[0].click();
        await wait(350);
        check('搜索态下改图标后仍是搜索结果', cards() === 2, '实际 ' + cards());
        check('搜索态下改图标后输入框关键词未被清掉', input.value === '测试', input.value);

        // ESC 清搜索
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await wait(300);
        check('搜索态按 ESC 清空输入框', input.value === '', input.value);
        check('搜索态按 ESC 恢复全部卡片', cards() === 5, '实际 ' + cards());
        check('退出搜索后「当前」统计回到 5', doc.getElementById('statCurrentCount').textContent === '5',
            'statCurrentCount=' + doc.getElementById('statCurrentCount').textContent);
        window.close();
    }

    // ---------- 2. 动态弹窗：图标选择器 / 文件夹选择器都能被 ESC 关掉 ----------
    {
        const window = boot();
        await wait(450);
        const doc = window.document;
        const openPicker = async function(id) {
            doc.querySelector('#urlList .url-card[data-id="' + id + '"]')
                .dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
            await wait(150);
            Array.from(doc.querySelector('.custom-context-menu').querySelectorAll('button'))
                .find(function(b) { return /选择图标|Pick icon/.test(b.textContent); }).click();
            await wait(250);
        };

        await openPicker('b1');
        check('图标选择器已打开', !!doc.querySelector('.icon-picker-modal'));
        doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await wait(250);
        check('ESC 关掉图标选择器', !doc.querySelector('.icon-picker-modal'));

        // 文件夹选择器（卡片「移动到目录」）
        doc.querySelector('#urlList .url-card[data-id="b2"]')
            .dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
        await wait(150);
        const moveBtn = Array.from(doc.querySelector('.custom-context-menu').querySelectorAll('button'))
            .find(function(b) { return /移入|Move to/i.test(b.textContent); });
        if (moveBtn) moveBtn.click();
        await wait(250);
        check('文件夹选择器已打开', !!doc.getElementById('folderSelect'));
        doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await wait(250);
        check('ESC 关掉文件夹选择器', !doc.getElementById('folderSelect'));
        window.close();
    }

    // ---------- 3. 镜像逐键恢复：书签在、设置/图标映射被清也要回填 ----------
    {
        const window = boot({
            storageMock: {
                bookList: JSON.stringify(SEED),
                nav_settings: { theme: 'light' },
                icon_map: { b1: { type: 'fa', value: 'fas fa-star' } }
            }
        });
        await wait(600);
        check('镜像里的设置被补回 localStorage', !!window.localStorage.getItem('nav_settings'),
            String(window.localStorage.getItem('nav_settings')).slice(0, 40));
        check('镜像里的站点图标映射被补回', !!window.localStorage.getItem('icon_map'),
            String(window.localStorage.getItem('icon_map')).slice(0, 40));
        check('补回的设置已生效（亮色）', window.document.documentElement.getAttribute('data-theme') === 'light',
            String(window.document.documentElement.getAttribute('data-theme')));
        window.close();
    }

    // ---------- 4. 裸域名自动补 https://，异常 scheme 仍拒绝 ----------
    {
        const window = boot();
        await wait(450);
        const doc = window.document;
        const items = function() { return JSON.parse(window.localStorage.getItem('bookList') || '[]'); };

        doc.getElementById('ctrlAddBtn').click();
        await wait(200);
        doc.getElementById('addName').value = '裸域名';
        doc.getElementById('addName').dispatchEvent(new window.Event('input', { bubbles: true }));
        doc.getElementById('addUrl').value = 'example.com';
        doc.getElementById('addUrl').dispatchEvent(new window.Event('input', { bubbles: true }));
        doc.getElementById('addUrl').dispatchEvent(new window.FocusEvent('blur'));
        await wait(150);
        check('裸域名失焦即补全并回写输入框',
            doc.getElementById('addUrl').value === 'https://example.com', doc.getElementById('addUrl').value);
        doc.getElementById('confirmAddBtn').click();
        await wait(300);
        const added = items().find(function(i) { return i.name === '裸域名'; });
        check('只输入裸域名也能添加，存的是 https:// 完整地址',
            !!added && added.url === 'https://example.com', added && added.url);

        const before = items().length;
        doc.getElementById('ctrlAddBtn').click();
        await wait(200);
        doc.getElementById('addName').value = '危险协议';
        doc.getElementById('addName').dispatchEvent(new window.Event('input', { bubbles: true }));
        doc.getElementById('addUrl').value = 'javascript:alert(1)';
        doc.getElementById('addUrl').dispatchEvent(new window.Event('input', { bubbles: true }));
        doc.getElementById('confirmAddBtn').click();
        await wait(250);
        check('javascript: 仍被拒绝', items().length === before, before + ' → ' + items().length);
        check('javascript: 给出网址错误提示',
            doc.getElementById('addUrlError').textContent.trim().length > 0, doc.getElementById('addUrlError').textContent);
        window.close();
    }

    suite.exit();
})();
