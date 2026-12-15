// 测试公共脚手架：统一断言、计数、失败退出与汇总输出。
// 以前九个脚本各自维护一份 check()/results/汇总，新脚本漏统计过几次，抽出来收口。
'use strict';

function createSuite(name) {
    const results = [];
    const started = Date.now();

    function check(title, ok, extra) {
        const pass = !!ok;
        results.push({ title: title, ok: pass, extra: extra });
        console.log((pass ? 'PASS ' : 'FAIL ') + title + (extra ? '  -> ' + extra : ''));
        return pass;
    }

    function passed() {
        return results.filter(function(r) { return r.ok; }).length;
    }

    function failed() {
        return results.length - passed();
    }

    // 统一收尾：打印「套件: 通过/总数 通过（耗时）」并返回退出码
    function finish() {
        const ms = Date.now() - started;
        const tail = '  ' + passed() + '/' + results.length + ' 通过';
        const head = name ? name + ':' : '';
        console.log('\n' + (head ? head : '') + tail + '（' + ms + 'ms）');
        if (failed()) {
            console.log('失败项：' + results.filter(function(r) { return !r.ok; })
                .map(function(r) { return r.title; }).join(' | '));
        }
        return failed() ? 1 : 0;
    }

    function exit() {
        process.exit(finish());
    }

    // 包一层异步入口：异常也算失败，避免 CI 把崩溃当成功
    function run(main) {
        Promise.resolve()
            .then(main)
            .then(function() { exit(); })
            .catch(function(e) {
                console.error('测试脚本异常:', e);
                results.push({ title: '脚本异常: ' + (e && e.message), ok: false });
                exit();
            });
    }

    return { check: check, results: results, passed: passed, failed: failed, finish: finish, exit: exit, run: run };
}

// jsdom 启动：解析 index.html → 装桩 → 写种子 → 按顺序 eval 脚本。
// 各测试原本各抄一份这段样板，现在统一在这里；差异部分走 before(window) 钩子。
function mountPage(options) {
    options = options || {};
    const fs = require('fs');
    const path = require('path');
    const { JSDOM } = require('jsdom');
    const DIR = path.resolve(__dirname, '..');
    const file = options.file || 'index.html';
    const dom = new JSDOM(fs.readFileSync(path.join(DIR, file), 'utf8'), {
        url: options.url || 'https://localhost/index.html',
        runScripts: 'dangerously',
        pretendToBeVisual: true
    });
    const window = dom.window;
    window.matchMedia = window.matchMedia || function() {
        return { matches: false, addListener: function() {}, removeListener: function() {} };
    };
    // 桩（chrome / canvas / 配额限制等）要在写种子之前装好
    if (options.before) options.before(window);
    const seeds = options.seeds || {};
    Object.keys(seeds).forEach(function(key) {
        if (seeds[key] !== undefined && seeds[key] !== null) window.localStorage.setItem(key, seeds[key]);
    });
    (options.scripts || ['js/sortable.min.js', 'js/lang.js', 'js/sanitize.js', 'js/main.js']).forEach(function(f) {
        let code = fs.readFileSync(path.join(DIR, f), 'utf8');
        // lang.js 用 const 声明，eval 时要挂到 window 上才能被 main.js 读到
        if (f.endsWith('lang.js')) code = code.replace('const LANG_DATA', 'window.LANG_DATA');
        window.eval(code);
    });
    return { window: window, dom: dom, DIR: DIR };
}

module.exports = { createSuite: createSuite, mountPage: mountPage };
