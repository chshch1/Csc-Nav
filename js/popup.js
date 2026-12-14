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

    const TEXT = {
        zh: {
            appName: '灵动导航 · 书签管家',
            total: '总卡片',
            bookmarks: '书签',
            folders: '文件夹',
            openNav: '打开导航主页',
            openSettings: '个性化设置',
            hint: '数据只保存在本机浏览器，可在设置中用坚果云 WebDAV 备份与恢复。'
        },
        en: {
            appName: 'LingDong Navigation',
            total: 'Total',
            bookmarks: 'Bookmarks',
            folders: 'Folders',
            openNav: 'Open Navigation',
            openSettings: 'Settings',
            hint: 'Data stays in this browser. Use Nutstore WebDAV in Settings to back up and restore.'
        }
    };

    function getLang() {
        try {
            const saved = localStorage.getItem(LANG_KEY);
            if (saved === 'zh' || saved === 'en') return saved;
        } catch (e) {}
        return (navigator.language || '').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
    }

    function applyLang() {
        const lang = getLang();
        const dict = TEXT[lang] || TEXT.zh;
        document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
        document.getElementById('appName').textContent = dict.appName;
        const versionEl = document.getElementById('appVersion');
        if (versionEl) versionEl.textContent = APP_VERSION ? 'v' + APP_VERSION : '';
        document.getElementById('lblTotal').textContent = dict.total;
        document.getElementById('lblBookmarks').textContent = dict.bookmarks;
        document.getElementById('lblFolders').textContent = dict.folders;
        document.getElementById('openNav').textContent = dict.openNav;
        document.getElementById('openSettings').textContent = dict.openSettings;
        document.getElementById('hint').textContent = dict.hint;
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
