// ESLint 平面配置：只查真会咬人的问题（未定义变量、重复声明、不可达代码、明显写错），
// 不做格式执法——格式交给各文件自己的手写风格，避免一次性引入上万条缩进告警。
const js = require('@eslint/js');

const BROWSER_GLOBALS = {
    window: 'readonly',
    document: 'readonly',
    navigator: 'readonly',
    location: 'readonly',
    localStorage: 'readonly',
    sessionStorage: 'readonly',
    console: 'readonly',
    setTimeout: 'readonly',
    clearTimeout: 'readonly',
    setInterval: 'readonly',
    clearInterval: 'readonly',
    requestAnimationFrame: 'readonly',
    fetch: 'readonly',
    URL: 'readonly',
    URLSearchParams: 'readonly',
    Blob: 'readonly',
    File: 'readonly',
    FileReader: 'readonly',
    FormData: 'readonly',
    TextDecoder: 'readonly',
    TextEncoder: 'readonly',
    DOMParser: 'readonly',
    XMLSerializer: 'readonly',
    Image: 'readonly',
    Audio: 'readonly',
    MutationObserver: 'readonly',
    IntersectionObserver: 'readonly',
    ResizeObserver: 'readonly',
    AbortController: 'readonly',
    crypto: 'readonly',
    btoa: 'readonly',
    atob: 'readonly',
    alert: 'readonly',
    confirm: 'readonly',
    prompt: 'readonly',
    chrome: 'readonly',
    CscSanitize: 'readonly',
    CscPinyin: 'readonly',
    history: 'readonly',
    getComputedStyle: 'readonly',
    LANG_DATA: 'writable',
    Sortable: 'readonly',
    pinyinPro: 'readonly',
    module: 'writable',
    require: 'readonly',
    globalThis: 'readonly',
    process: 'readonly',
    __dirname: 'readonly',
    Buffer: 'readonly'
};

module.exports = [
    {
        ignores: ['node_modules/**', 'dist/**', 'js/sortable.min.js', 'js/pinyin.js', 'fonts/**']
    },
    js.configs.recommended,
    {
        files: ['js/**/*.js', 'tests/**/*.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'script',
            globals: BROWSER_GLOBALS
        },
        rules: {
            // 这些是真 bug：拼错的变量名、重复声明、写完就忘的 return
            'no-undef': 'error',
            'no-dupe-keys': 'error',
            'no-dupe-args': 'error',
            'no-dupe-class-members': 'error',
            'no-unreachable': 'error',
            'no-const-assign': 'error',
            'no-self-assign': 'error',
            'no-self-compare': 'error',
            'no-sparse-arrays': 'error',
            'no-unsafe-negation': 'error',
            'no-fallthrough': 'error',
            'no-redeclare': 'error',
            'no-cond-assign': ['error', 'except-parens'],
            'no-empty': ['error', { allowEmptyCatch: true }],
            'no-unused-vars': ['error', {
                args: 'none',
                caughtErrors: 'none',
                varsIgnorePattern: '^_'
            }],
            // 调试残留（console.warn/error 是有意保留的降级日志）
            'no-debugger': 'error',
            'no-alert': 'off',
            'eqeqeq': 'off',
            'no-var': 'off'
        }
    },
    {
        files: ['tests/**/*.js'],
        languageOptions: { sourceType: 'commonjs' }
    },
    {
        // lang.js 自己声明了全局常量 LANG_DATA，与 eslint 的 globals 声明天然冲突
        files: ['js/lang.js'],
        rules: { 'no-redeclare': 'off', 'no-unused-vars': 'off' }
    }
];
