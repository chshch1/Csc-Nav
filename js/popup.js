// 灵动导航 - 工具栏弹窗
// 只读取本地数据做概览，不修改任何书签
(function() {
    const STORAGE_KEY = 'bookList';
    const LANG_KEY = 'nav_language';
    // 版本号取自 manifest，不再手写常量（原来这里写死 2.4.0，装到 2.5.x 后弹窗还显示旧版本）
    const APP_VERSION = (function() {
        try {
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
                return chrome.runtime.getManifest().version || '';
            }
        } catch (e) {}
        return '';
    })();

    // 文案走 js/lang.js 同一份语言包（popup.html 里先加载 lang.js），
    // 以前这里自带一套词典，改一处文案要改两个文件，久了必然对不上
    function getLang() {
        try {
            const saved = localStorage.getItem(LANG_KEY);
            if (saved === 'zh' || saved === 'en') return saved;
        } catch (e) {}
        return (navigator.language || '').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
    }

    function t(key) {
        if (typeof LANG_DATA === 'undefined') return key;
        const lang = getLang();
        const dict = LANG_DATA[lang] || {};
        return dict[key] || (LANG_DATA.zh ? LANG_DATA.zh[key] : '') || key;
    }

    function applyLang() {
        const lang = getLang();
        document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
        document.getElementById('appName').textContent = t('appNameFull');
        const versionEl = document.getElementById('appVersion');
        if (versionEl) versionEl.textContent = APP_VERSION ? 'v' + APP_VERSION : '';
        document.getElementById('lblTotal').textContent = t('popupStatTotal');
        document.getElementById('lblBookmarks').textContent = t('statsBookmarks');
        document.getElementById('lblFolders').textContent = t('popupStatFolders');
        document.getElementById('openNav').textContent = t('popupOpenNav');
        document.getElementById('openSettings').textContent = t('settingsTitle');
        document.getElementById('hint').textContent = t('popupHint');
    }

    function renderStats(items) {
        const list = Array.isArray(items) ? items : [];
        const folders = list.filter(function(v) { return v && v.type === 'folder'; }).length;
        document.getElementById('statTotal').textContent = list.length;
        document.getElementById('statBookmarks').textContent = list.length - folders;
        document.getElementById('statFolders').textContent = folders;
    }

    function loadStats() {
        let list = null;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) list = JSON.parse(raw);
        } catch (e) {}
        if (Array.isArray(list)) {
            renderStats(list);
            return;
        }
        // localStorage 被清过时，从扩展存储镜像里读
        try {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.get(STORAGE_KEY, function(data) {
                    renderStats(data && data[STORAGE_KEY]);
                });
                return;
            }
        } catch (e) {}
        renderStats([]);
    }

    function openPage(file) {
        const url = chrome.runtime.getURL(file);
        try {
            chrome.tabs.create({ url: url });
        } catch (e) {
            window.open(url, '_blank');
        }
        window.close();
    }

    document.getElementById('openNav').addEventListener('click', function() {
        openPage('index.html');
    });
    document.getElementById('openSettings').addEventListener('click', function() {
        openPage('index.html#settings');
    });

    applyLang();
    loadStats();
})();
