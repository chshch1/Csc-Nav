// 复现并验证「弹窗内拖选文字，指针划出框外松手导致弹窗自动关闭」
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const DIR = path.resolve(__dirname, '..');

const results = [];
function check(name, ok, extra) { results.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  -> ' + extra : '')); }

const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
const dom = new JSDOM(html, { url: 'https://localhost/index.html', runScripts: 'dangerously', pretendToBeVisual: true });
const { window } = dom;
window.matchMedia = window.matchMedia || function() { return { matches: false, addListener() {}, removeListener() {} }; };
['js/sortable.min.js', 'js/lang.js', 'js/main.js'].forEach(function(f) {
    let code = fs.readFileSync(path.join(DIR, f), 'utf8');
    if (f.endsWith('lang.js')) code = code.replace('const LANG_DATA', 'window.LANG_DATA');
    window.eval(code);
});

setTimeout(() => {
    const doc = window.document;
    const editModal = doc.getElementById('editModal');
    const input = doc.getElementById('editName');
    const M = (el, type) => el.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
    const clickOn = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, view: window }));

    // 场景一：在输入框里按下 -> 指针移到遮罩上松开（浏览器会以共同祖先遮罩为 click target）
    editModal.style.display = 'flex';
    M(input, 'mousedown');
    M(editModal, 'mouseup');
    clickOn(editModal);
    check('弹窗内拖选文字、在框外松手后弹窗不关闭', editModal.style.display === 'flex', 'display=' + editModal.style.display);

    // 场景二：真的点遮罩空白处应该关闭
    M(editModal, 'mousedown');
    M(editModal, 'mouseup');
    clickOn(editModal);
    check('直接点遮罩空白处仍然关闭', editModal.style.display === 'none', 'display=' + editModal.style.display);

    // 场景三：设置面板里拖滑块出界也不关闭
    const settingsModal = doc.getElementById('settingsModal');
    const slider = doc.getElementById('maxColumns') || doc.querySelector('input[type=range]');
    doc.getElementById('settingsBtn').click();
    const opened = settingsModal.style.display === 'flex';
    M(slider, 'mousedown');
    M(settingsModal, 'mouseup');
    clickOn(settingsModal);
    check('设置面板拖滑块出界不关闭', opened && settingsModal.style.display === 'flex', 'display=' + settingsModal.style.display);

    // 场景四：设置面板点遮罩仍可关闭
    M(settingsModal, 'mousedown');
    clickOn(settingsModal);
    check('设置面板点遮罩仍可关闭', settingsModal.style.display === 'none', 'display=' + settingsModal.style.display);

    // 场景五：输入框内正常点击不受影响
    editModal.style.display = 'flex';
    M(input, 'mousedown');
    M(input, 'mouseup');
    clickOn(input);
    check('输入框内正常点击不关闭弹窗', editModal.style.display === 'flex', 'display=' + editModal.style.display);

    const pass = results.filter(Boolean).length;
    console.log('\n合计: ' + pass + '/' + results.length + ' 通过');
    process.exit(pass === results.length ? 0 : 1);
}, 900);
