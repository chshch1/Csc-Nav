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

// jsdom 启动：加载 index.html + 可选桩（chrome / localStorage 种子）
function bootPage(options) {
    const fs = require('fs');
    const path = require('path');
    const { JSDOM } = require('jsdom');
    const DIR = path.resolve(__dirname, '..');
    options = options || {};
    const dom = new JSDOM(fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), {
        url: 'https://localhost/index.html',
        runScripts: 'dangerously',
        pretendToBeVisual: true
    });
    const { window } = dom;
    window.matchMedia = window.matchMedia || function() {
        return { matches: false, addListener: function() {}, removeListener: function() {} };
    };
    if (options.seed) window.localStorage.setItem('bookList', options.seed);
    if (options.settings) window.localStorage.setItem('nav_settings', options.settings);
    if (options.manual) window.localStorage.setItem('manual_icon_map', options.manual);
    if (!options.noChrome) {
        window.chrome = {
            runtime: {
                getManifest: function() { return { version: '9.9.9' }; },
                getURL: function(p) { return 'chrome-extension://bdlacgfldlahjkhfnjjgmeaokmaaabkl' + p; }
            },
            storage: {
                local: {
                    set: function(obj, cb) { if (cb) cb(); },
                    get: function(keys, cb) { if (cb) cb({}); }
                },
                onChanged: { addListener: function() {} }
            }
        };
    }
    return { window: window, dom: dom, DIR: DIR };
}

module.exports = { createSuite: createSuite, bootPage: bootPage };
