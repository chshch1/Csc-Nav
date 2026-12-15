// 第二轮审核修复回归：损坏原文可重复另存并按份数清理、自动备份失败退避、坚果云提示
const fs = require('fs');
const path = require('path');
const { createSuite, mountPage } = require('./harness');
const suite = createSuite('r2-fixes');
const check = suite.check;
const wait = function(ms) { return new Promise(function(r) { setTimeout(r, ms); }); };

const SEED = JSON.stringify([
    { id: 'b1', name: '测试站点', url: 'https://one.example.com', type: 'bookmark' }
]);

const listCorruptKeys = function(window) {
    const out = [];
    for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.indexOf('bookList_corrupt_') === 0) out.push(k);
    }
    return out.sort();
};

(async () => {
    // ---------- 1. 损坏原文：预置 5 份旧备份，再损坏一次应只留最近 3 份 ----------
    {
        const seeds = { bookList: '{ broken json' };
        for (let i = 1; i <= 5; i++) seeds['bookList_corrupt_17000000000' + i] = '{"old":' + i + '}';
        const { window } = mountPage({ seeds: seeds });
        await wait(600);
        const keys = listCorruptKeys(window);
        check('再次损坏时仍会另存原文（旧的按份数清理）', keys.length === 3, keys.join(' | '));
        // 预置 5 份旧的（001~005），加上这次新增共 6 份 → 应删最旧 3 份，留 004 / 005 / 新增
        check('删掉最旧的三份，只留最近三份',
            keys.indexOf('bookList_corrupt_170000000001') === -1 &&
            keys.indexOf('bookList_corrupt_170000000002') === -1 &&
            keys.indexOf('bookList_corrupt_170000000003') === -1 &&
            keys.indexOf('bookList_corrupt_170000000004') > -1 &&
            keys.indexOf('bookList_corrupt_170000000005') > -1,
            JSON.stringify(keys));
        check('最新一份里是这次损坏的原文',
            window.localStorage.getItem(keys[keys.length - 1]) === '{ broken json',
            String(window.localStorage.getItem(keys[keys.length - 1])).slice(0, 20));
        window.close();
    }

    // ---------- 2. 修好数据后损坏标记复位：下一次损坏还能另存 ----------
    {
        const { window } = mountPage({ seeds: { bookList: '{ broken again' } });
        await wait(500);
        const doc = window.document;
        const before = listCorruptKeys(window).length;
        // 通过界面加一张卡 → saveList 成功 → 内部损坏标记复位
        doc.getElementById('ctrlAddBtn').click();
        await wait(200);
        doc.getElementById('addName').value = '修复后新增';
        doc.getElementById('addName').dispatchEvent(new window.Event('input', { bubbles: true }));
        doc.getElementById('addUrl').value = 'https://fixed.example.com';
        doc.getElementById('addUrl').dispatchEvent(new window.Event('input', { bubbles: true }));
        doc.getElementById('confirmAddBtn').click();
        await wait(400);
        check('损坏后仍能通过界面写入正常数据',
            JSON.parse(window.localStorage.getItem('bookList') || '[]').length === 1,
            window.localStorage.getItem('bookList'));
        check('写成功后没有额外残留损坏备份', listCorruptKeys(window).length === before, String(before));
        window.close();
    }
    {
        // 同一页面里：损坏 → 修复 → 再损坏（模拟第二次事故），两份原文都应存在
        const { window } = mountPage({ seeds: { bookList: 'x' } });
        await wait(500);
        const doc = window.document;
        doc.getElementById('ctrlAddBtn').click();
        await wait(200);
        doc.getElementById('addName').value = '一条正常数据';
        doc.getElementById('addName').dispatchEvent(new window.Event('input', { bubbles: true }));
        doc.getElementById('addUrl').value = 'https://ok.example.com';
        doc.getElementById('addUrl').dispatchEvent(new window.Event('input', { bubbles: true }));
        doc.getElementById('confirmAddBtn').click();
        await wait(400);
        const first = listCorruptKeys(window).length;
        // 再写一份坏数据并触发一次读取（切到删除模式会重绘 → getList）
        window.localStorage.setItem('bookList', '{ bad second time');
        doc.getElementById('ctrlDeleteBtn').click();
        await wait(300);
        const second = listCorruptKeys(window).length;
        check('修复后再次损坏会生成新的备份（标记已复位）', second === first + 1, first + ' → ' + second);
        window.close();
    }

    // ---------- 3. 自动备份失败退避：冷却期内不再发请求 ----------
    {
        const calls = [];
        const { window } = mountPage({
            before: function(w) {
                w.fetch = function(url, opts) { calls.push(String(url)); return Promise.reject(new Error('offline')); };
            },
            seeds: {
                bookList: SEED,
                webdav_settings: JSON.stringify({ username: 'u@example.com', password: 'pwd' }),
                auto_backup_fail_state: JSON.stringify({ ts: Date.now(), count: 2 })
            }
        });
        await wait(1500);
        check('冷却期内不再打 WebDAV 请求', calls.length === 0, calls.join(' | '));
        window.close();
    }
    {
        // 冷却已过：允许再试一次，失败要记下次数与时间
        const calls = [];
        const { window } = mountPage({
            before: function(w) {
                w.fetch = function(url, opts) {
                    calls.push(String(url));
                    return Promise.reject(new Error('offline'));
                };
            },
            seeds: {
                bookList: SEED,
                webdav_settings: JSON.stringify({ username: 'u@example.com', password: 'pwd' }),
                auto_backup_fail_state: JSON.stringify({ ts: Date.now() - 7 * 3600 * 1000, count: 2 })
            }
        });
        await wait(2000);
        const state = JSON.parse(window.localStorage.getItem('auto_backup_fail_state') || '{}');
        check('冷却过期后会重试一次', calls.length > 0, String(calls.length));
        check('失败后记录次数（2 → 3）与时间',
            state.count === 3 && typeof state.ts === 'number' && Date.now() - state.ts < 60000,
            JSON.stringify(state));
        check('当日备份日期没有被写成「已完成」', !window.localStorage.getItem('auto_backup_last_date'),
            String(window.localStorage.getItem('auto_backup_last_date')));
        window.close();
    }

    // ---------- 4. 坚果云提示（设置面板与语言包） ----------
    {
        const { window } = mountPage({ seeds: { bookList: SEED, nav_language: 'zh' } });
        await wait(500);
        const doc = window.document;
        doc.getElementById('settingsBtn').click();
        await wait(150);
        const note = doc.querySelector('.webdav-note');
        check('设置面板写明「仅支持坚果云」', !!note && /仅支持坚果云/.test(note.textContent),
            note && note.textContent.trim().slice(0, 40));
        window.close();

        const lang = fs.readFileSync(path.resolve(__dirname, '../js/lang.js'), 'utf8');
        check('中英文案都声明了仅支持坚果云',
            /webdavNote: '[^']*仅支持坚果云/.test(lang) && /webdavNote: '[^']*Nutstore[^']*WebDAV only/.test(lang));
    }

    suite.exit();
})();
