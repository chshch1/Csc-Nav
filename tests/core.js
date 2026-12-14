// 用 jsdom 对构建后的新标签页做一轮冒烟测试
const path = require('path');
const { JSDOM } = require('jsdom');

const DIR = path.resolve(__dirname, '..');
const results = [];
function check(name, ok, extra) {
    results.push({ name, ok, extra });
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  -> ' + extra : ''));
}

(async () => {
    const fs = require('fs');
    const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
    const dom = new JSDOM(html, {
        url: 'https://localhost/index.html',
        runScripts: 'dangerously',
        pretendToBeVisual: true
    });
    const { window } = dom;
    window.matchMedia = window.matchMedia || function() { return { matches: false, addListener() {}, removeListener() {} }; };
    // 手工按顺序注入脚本，jsdom 不解析 file/相对资源
    ['js/sortable.min.js', 'js/lang.js', 'js/main.js'].forEach(function(f) {
        let code = fs.readFileSync(path.join(DIR, f), 'utf8');
        if (f.endsWith('lang.js')) code = code.replace('const LANG_DATA', 'window.LANG_DATA');
        window.eval(code);
    });
    const errors = [];
    window.addEventListener('error', e => errors.push('window error: ' + e.message));
    const origError = console.error;
    await new Promise(r => setTimeout(r, 800)); // 等脚本加载 + 初始化
    const doc = window.document;

    check('页面无未捕获错误', errors.length === 0, errors.join(' | '));
    const cards = doc.querySelectorAll('#urlList .url-card');
    check('根目录渲染 5 张卡片（2 目录 + 3 书签）', cards.length === 5, '实际 ' + cards.length);
    const cols = doc.getElementById('urlList').dataset.columns;
    check('列数按宽度计算并写入 dataset', !!cols && +cols >= 1, 'columns=' + cols);
    check('卡片数量与统计面板一致', doc.getElementById('statTotal').textContent === '7', 'statTotal=' + doc.getElementById('statTotal').textContent);

    // 设置面板
    doc.getElementById('settingsBtn').click();
    check('点击设置打开设置弹窗', doc.getElementById('settingsModal').style.display === 'flex');

    // 列数滑块
    const slider = doc.getElementById('maxColumnsSlider');
    slider.value = '8';
    slider.dispatchEvent(new window.Event('input', { bubbles: true }));
    const cols8 = +doc.getElementById('urlList').dataset.columns;
    check('列数滑块生效（8 列上限）', cols8 >= 1 && cols8 <= 8, 'columns=' + cols8);

    doc.getElementById('closeSettingsBtn').click();
    check('关闭设置弹窗', doc.getElementById('settingsModal').style.display === 'none');

    // 添加卡片
    doc.getElementById('ctrlAddBtn').click();
    check('打开添加弹窗', doc.getElementById('addModal').style.display === 'flex');
    const nameInput = doc.getElementById('addName');
    const urlInput = doc.getElementById('addUrl');
    nameInput.value = '测试站点';
    urlInput.value = 'https://example.com';
    nameInput.dispatchEvent(new window.Event('input', { bubbles: true }));
    urlInput.dispatchEvent(new window.Event('input', { bubbles: true }));
    doc.getElementById('confirmAddBtn').click();
    check('添加卡片后数量变为 6', doc.querySelectorAll('#urlList .url-card').length === 6,
        '实际 ' + doc.querySelectorAll('#urlList .url-card').length);

    // Toast（原模态提示）
    const searchInput = doc.getElementById('searchInput');
    searchInput.value = '';
    doc.getElementById('searchBtn').click();
    await new Promise(r => setTimeout(r, 50));
    check('空关键词搜索弹出非阻塞 Toast', doc.querySelectorAll('#toastStack .toast').length >= 1,
        'toast 数量 ' + doc.querySelectorAll('#toastStack .toast').length);
    check('不再使用阻塞式提示弹窗', !doc.getElementById('messageModal'));

    // 本地搜索
    searchInput.value = '测试';
    searchInput.dispatchEvent(new window.Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 400));
    check('本地搜索命中 1 张卡片', doc.querySelectorAll('#urlList .url-card').length === 1,
        '实际 ' + doc.querySelectorAll('#urlList .url-card').length);
    doc.getElementById('searchClearBtn').click();
    await new Promise(r => setTimeout(r, 50));
    check('清除搜索后恢复全部卡片', doc.querySelectorAll('#urlList .url-card').length === 6,
        '实际 ' + doc.querySelectorAll('#urlList .url-card').length);

    // 删除模式
    doc.getElementById('ctrlDeleteBtn').click();
    const firstCard = doc.querySelector('#urlList .url-card');
    firstCard.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    check('删除模式选中卡片出现红框类', firstCard.classList.contains('selected-for-delete'));
    doc.getElementById('ctrlDeleteBtn').click();
    check('二次点击删除弹出批量确认', doc.getElementById('batchDeleteModal').style.display === 'flex');
    doc.getElementById('confirmBatchDeleteBtn').click();
    await new Promise(r => setTimeout(r, 50));
    check('确认后卡片被删除（剩 5 张）', doc.querySelectorAll('#urlList .url-card').length === 5,
        '实际 ' + doc.querySelectorAll('#urlList .url-card').length);

    // 文件夹进入 / 返回
    const folderCard = [...doc.querySelectorAll('#urlList .url-card.folder-card')][0];
    if (folderCard) {
        folderCard.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
        const folderBtn = doc.getElementById('ctrlAddFolderBtn');
        check('进入文件夹后按钮变为主页', folderBtn.classList.contains('folder-home-mode'));
        folderBtn.click();
        check('点击主页返回根目录', !folderBtn.classList.contains('folder-home-mode'));
    }

    // 右键菜单
    const card2 = doc.querySelector('#urlList .url-card');
    const menuEvent = new window.MouseEvent('contextmenu', { bubbles: true, clientX: 100, clientY: 100 });
    card2.dispatchEvent(menuEvent);
    const menu = doc.getElementById('customContextMenu');
    check('右键卡片弹出菜单', !!menu && menu.style.display === 'block' && menu.children.length >= 4,
        '菜单项 ' + (menu ? menu.children.length : 0));

    // 数据镜像写入 chrome.storage.local（无 chrome 时应静默降级）
    const raw = window.localStorage.getItem('bookList');
    check('数据写入 localStorage.bookList（种子7+新增1-删除1=7）', !!raw && JSON.parse(raw).length === 7, '实际 ' + (raw ? JSON.parse(raw).length : 'null'));

    console.log('\n合计: ' + results.filter(r => r.ok).length + '/' + results.length + ' 通过');
    if (results.some(r => !r.ok)) process.exitCode = 1;
    dom.window.close();
})().catch(e => { console.error('测试脚本异常:', e); process.exit(1); });
