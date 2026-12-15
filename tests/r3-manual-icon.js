// 第三轮修复回归：手动层与自动分配层口径对齐
// 之前 usedIconSet 只由 icon_map（自动层）重建，manual_icon_map 完全不参与，
// 于是「A 卡手选了星星」之后，新加的卡照样可能被自动分到星星，两张卡撞图标。
const fs = require('fs');
const path = require('path');
const { createSuite, mountPage } = require('./harness');
const suite = createSuite('r3-manual-icon');
const check = suite.check;
const wait = function(ms) { return new Promise(function(r) { setTimeout(r, ms); }); };

const mainJs = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
const POOL = Array.from(
    (mainJs.match(/const ICON_POOL = \[([\s\S]*?)\];/) || ['', ''])[1]
        .matchAll(/"((?:fas|fab) fa-[a-z0-9-]+)"/g)
).map(function(m) { return m[1]; });

(async () => {
    // 12 张卡手动选走池子前 12 个图标；另有 30 张卡没有任何图标，
    // 启动时会被自动分配。手动占用的那 12 个绝不能落到这 30 张上。
    const manualCount = 12;
    const autoCount = 30;
    const items = [];
    const manual = {};
    for (let i = 0; i < manualCount; i++) {
        const id = 'm' + i;
        items.push({ id: id, name: '手选' + i, url: 'https://m' + i + '.example.com', type: 'bookmark' });
        manual[id] = { type: 'fa', value: POOL[i] };
    }
    for (let i = 0; i < autoCount; i++) {
        items.push({ id: 'a' + i, name: '自动' + i, url: 'https://a' + i + '.example.com', type: 'bookmark' });
    }

    const { window } = mountPage({ seeds: {
        bookList: JSON.stringify(items),
        manual_icon_map: JSON.stringify(manual),
        nav_language: 'en'
    } });
    await wait(1200);

    const map = JSON.parse(window.localStorage.getItem('icon_map') || '{}');
    const manualValues = new Set(Object.keys(manual).map(function(id) { return manual[id].value; }));

    const clashes = [];
    items.forEach(function(item) {
        if (manual[item.id]) return;                       // 自己手选的卡不算撞
        const got = map[item.id];
        if (got && manualValues.has(got)) clashes.push(item.id + '=' + got);
    });
    // 30 次分配里撞上 12 个受限图标的机会接近 97%，没修的话这里几乎必红
    check('自动分配避开已被手动选走的图标', clashes.length === 0, clashes.join(' | ') || '无碰撞');

    // 池子口径：自动层分出去的图标之间也不能重复（42 张卡远小于 104 个池子容量）
    const autoValues = items.filter(function(i) { return !manual[i.id]; })
        .map(function(i) { return map[i.id]; }).filter(Boolean);
    check('自动分配互不重复（池子没被手动层错误地挤小或放大）',
        new Set(autoValues).size === autoValues.length,
        autoValues.length + ' 张 / 去重后 ' + new Set(autoValues).size);

    // 手动卡自己的回退图标（favicon 取不到时用）也必须是一个真实存在池内图标
    const manualFallbacks = Object.keys(manual).map(function(id) { return map[id]; }).filter(Boolean);
    check('手动卡仍保留池内的回退图标',
        manualFallbacks.length === manualCount && manualFallbacks.every(function(ic) { return POOL.indexOf(ic) > -1; }),
        manualFallbacks.length + ' 张');

    suite.exit();
})().catch(function(e) {
    console.error('测试脚本异常:', e);
    suite.check('脚本异常: ' + (e && e.message), false);
    suite.exit();
});
