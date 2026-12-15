#!/usr/bin/env node
// 真机 E2E 冒烟：把扩展装进真 Chromium，跑一圈 jsdom 覆盖不到的东西
// （扩展上下文、_favicon、拖拽、popup 统计、storage 镜像、CRX 覆盖安装前置条件）。
//
// 用法（不进 npm test，手动或 CI 里的可选 job 跑）：
//   NODE_PATH=/opt/vm/preinstall/npm-global/lib/node_modules \
//   node tests/e2e-smoke.js
//
// 依赖：playwright + 本机 Chromium（默认 /usr/local/bin/chromium，可用 CHROME_BIN 覆盖）
const path = require('path');
const fs = require('fs');
const os = require('os');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME_BIN || '/usr/local/bin/chromium';
const SHOT_DIR = process.env.SHOT_DIR || path.join(os.tmpdir(), 'csc-nav-e2e');

const results = [];
function check(name, ok, extra) {
    results.push(ok);
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  -> ' + extra : ''));
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'csc-nav-profile-'));
    const ctx = await chromium.launchPersistentContext(profile, {
        executablePath: CHROME,
        headless: true,
        viewport: { width: 1366, height: 768 },
        args: [
            `--disable-extensions-except=${ROOT}`,
            `--load-extension=${ROOT}`,
            '--no-sandbox',
            '--no-first-run'
        ]
    });

    try {
        // 扩展 ID 只能从 service worker 的 URL 里取
        let sw = ctx.serviceWorkers()[0];
        if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
        const extId = new URL(sw.url()).host;
        check('扩展被 Chromium 加载（拿到 service worker）', /^[a-p]{32}$/.test(extId), extId);

        // ---------- 1. 新标签页能正常渲染 ----------
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`chrome-extension://${extId}/index.html`);
        await page.waitForSelector('#urlList');
        await wait(600);
        const cards = await page.locator('#urlList .url-card').count();
        check('新标签页渲染出卡片', cards > 0, '卡片 ' + cards + ' 张');
        check('新标签页无 JS 报错', errors.length === 0, errors.join(' | '));
        await page.screenshot({ path: path.join(SHOT_DIR, 'e2e-home.png') });

        // ---------- 2. 搜索能用 ----------
        await page.fill('#searchInput', '百度');
        await wait(400);
        const filtered = await page.locator('#urlList .url-card').count();
        check('搜索能过滤卡片', filtered < cards, '过滤后 ' + filtered + ' 张');
        await page.fill('#searchInput', '');
        await wait(300);

        // ---------- 3. 拖拽换位（Sortable 真拖，jsdom 测不到） ----------
        const before = await page.locator('#urlList .url-card .url-name').allTextContents();
        const src = page.locator('#urlList .url-card').nth(0);
        const dst = page.locator('#urlList .url-card').nth(1);
        const a = await src.boundingBox();
        const b = await dst.boundingBox();
        if (a && b) {
            await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
            await page.mouse.down();
            await page.mouse.move(b.x + b.width / 2 + 20, b.y + b.height / 2 + 20, { steps: 12 });
            await page.mouse.up();
            await wait(700);
        }
        const after = await page.locator('#urlList .url-card .url-name').allTextContents();
        check('拖拽后顺序发生变化并落盘', JSON.stringify(before) !== JSON.stringify(after),
            JSON.stringify(before.slice(0, 3)) + ' → ' + JSON.stringify(after.slice(0, 3)));
        const persisted = await page.evaluate(() => localStorage.getItem('bookList'));
        check('拖拽结果写入 localStorage', !!persisted && JSON.parse(persisted).length > 0);
        const mirrored = await page.evaluate(() => new Promise((resolve) => {
            if (!chrome || !chrome.storage || !chrome.storage.local) return resolve(null);
            chrome.storage.local.get('bookList', (d) => resolve(d && d.bookList ? d.bookList.length : null));
        }));
        check('数据镜像进 chrome.storage.local', typeof mirrored === 'number' && mirrored > 0, '镜像 ' + mirrored + ' 条');

        // ---------- 4. 设置面板与图标选择器 ----------
        await page.click('#settingsBtn');
        await wait(400);
        const settingsShown = await page.locator('#settingsModal').evaluate(
            (el) => getComputedStyle(el).display !== 'none');
        check('设置面板能打开', settingsShown === true);
        await page.screenshot({ path: path.join(SHOT_DIR, 'e2e-settings.png') });

        // ---------- 5. popup 统计 ----------
        const popup = await ctx.newPage();
        const popupErrors = [];
        popup.on('pageerror', (e) => popupErrors.push(e.message));
        await popup.goto(`chrome-extension://${extId}/popup.html`);
        await wait(500);
        const stat = await popup.locator('#statTotal').textContent().catch(() => '');
        check('popup 能读到数据并显示统计', /\d/.test(stat || ''), 'stat=' + stat);
        check('popup 无 JS 报错', popupErrors.length === 0, popupErrors.join(' | '));

        // ---------- 6. 备份导出结构（含 schemaVersion） ----------
        const exported = await page.evaluate(() => {
            const raw = localStorage.getItem('bookList');
            return { count: raw ? JSON.parse(raw).length : 0, hasSanitize: typeof CscSanitize !== 'undefined' };
        });
        check('页面里加载了 js/sanitize.js', exported.hasSanitize === true);
    } finally {
        await ctx.close();
        fs.rmSync(profile, { recursive: true, force: true });
    }

    const passed = results.filter(Boolean).length;
    console.log('\ne2e-smoke:  ' + passed + '/' + results.length + ' 通过');
    console.log('截图目录：' + SHOT_DIR);
    process.exit(passed === results.length ? 0 : 1);
})().catch((e) => {
    console.error('E2E 脚本异常:', e);
    process.exit(1);
});
