// 灵动导航主程序 - 本地搜索增强版（含表单验证 + 右键菜单）
(function() {
    // ==================== 配置 ====================
    const STORAGE_KEY = 'bookList';
    const SETTINGS_KEY = 'nav_settings';
    const BG_SETTINGS_KEY = 'bg_settings';
    const LANG_KEY = 'nav_language';
    const WEBDAV_SETTINGS_KEY = 'webdav_settings';
    const SEARCH_HISTORY_KEY = 'search_history';
    const AUTO_BACKUP_KEY = 'auto_backup_last_date';
    const ICON_MAP_KEY = 'icon_map';
    // 手动图标覆盖层：{ [卡片id]: { type: 'favicon' | 'fa', value?: 'fas fa-code' } }
    // 单独存一个 key，而不是把 icon_map 直接当手动层：icon_map 里是历史自动分配的图标，
    // 若混在一起，老用户的每条卡片都会被误判成「手动指定」，站点图标永远出不来。
    const MANUAL_ICON_KEY = 'manual_icon_map';
    const FAVICON_SIZE = 32;
    // 探测「Chrome 拿不到真图标时返回的那张默认地球图」用的假域名，永远不会有缓存
    const FAVICON_PROBE_PAGE = 'https://csc-nav-probe.invalid/';
    const DEFAULT_ODD_COLOR = "#1a3a4a";
    const DEFAULT_EVEN_COLOR = "#4a2a3a";
    const DEFAULT_OPACITY = 60;
    const DEFAULT_ROW_GAP = 23;
    const DEFAULT_COL_GAP = 12;
    const DEFAULT_FONT_SIZE = 1.5;
    // 亮色主题下的默认卡片交替底色（与深色档分开存，切主题不会互相覆盖用户自选色）
    const DEFAULT_LIGHT_ODD_COLOR = "#ffffff";
    const DEFAULT_LIGHT_EVEN_COLOR = "#dbe7f5";
    const MAX_HISTORY = 10;

    // 版本号唯一权威来源是 manifest.json：CI 用 tag 校准后，界面自动跟着变，不用再改代码
    const EXT_VERSION = (function() {
        try {
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
                return chrome.runtime.getManifest().version || '';
            }
        } catch (e) {}
        return '';
    })();

    const APP_CONFIG = {
        version: EXT_VERSION || '0.1.0',
        updateDate: '2026/12/15',
        author: 'chshch',
        MOVE_HOVER_DELAY: 800,
        MIN_CARD_WIDTH: 150,
        WEBDAV_SERVER: 'https://dav.jianguoyun.com/dav/',
        BACKUP_DIR: 'Lingdong/',
        BACKUP_FILE_NAME: 'lingdong_nav_backup.json',
        AUTO_BACKUP_FILE_NAME: 'lingdong_nav_auto_backup.json',
        // 按时间归档的历史版本目录与保留份数
        BACKUP_VERSIONS_DIR: 'Lingdong/versions/',
        VERSION_KEEP: 5,
        SEARCH_ENGINES: {
            baidu: { name: 'Baidu', url: 'https://www.baidu.com/s?wd=' },
            google: { name: 'Google', url: 'https://www.google.com.hk/search?q=' },
            bing: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
            wechat: { name: 'WeChat', url: 'https://www.sogou.com/iweixin?tab=weixin_vertical&query=' },
            toutiao: { name: 'Toutiao', url: 'https://so.toutiao.com/search?dvpf=pc&keyword=' },
            qihu: { name: '360', url: 'https://www.so.com/s?q=' }
        }
    };

    const ICON_POOL = [
        "fas fa-link", "fas fa-compass", "fas fa-chart-line",
        "fas fa-cloud", "fas fa-code", "fas fa-database", "fas fa-envelope", "fas fa-file-alt",
        "fas fa-home", "fas fa-image", "fas fa-laptop-code", "fas fa-music",
        "fas fa-newspaper", "fas fa-palette", "fas fa-phone-alt", "fas fa-plane", "fas fa-rocket",
        "fas fa-search", "fas fa-shield-alt", "fas fa-shopping-cart", "fas fa-star", "fas fa-tachometer-alt",
        "fas fa-tasks", "fas fa-terminal", "fas fa-university", "fas fa-user-graduate", "fas fa-video",
        "fas fa-wifi", "fas fa-crown", "fas fa-dice-d6", "fas fa-gem",
        "fas fa-robot", "fas fa-brain", "fas fa-calculator", "fas fa-chalkboard-user", "fas fa-chart-simple",
        "fas fa-clock", "fas fa-cloud-sun", "fas fa-comments", "fas fa-cubes", "fas fa-dharmachakra",
        "fas fa-dove", "fas fa-dragon", "fas fa-dumbbell", "fas fa-futbol", "fas fa-gamepad",
        "fas fa-graduation-cap", "fas fa-hands-helping", "fas fa-heartbeat", "fas fa-key", "fas fa-leaf",
        "fas fa-lightbulb", "fas fa-lock", "fas fa-mug-hot", "fas fa-pen-fancy", "fas fa-satellite-dish",
        "fas fa-camera", "fas fa-car", "fas fa-cat", "fas fa-chalkboard", "fas fa-church",
        "fas fa-city", "fas fa-clipboard-list", "fas fa-coffee", "fas fa-cogs",
        "fas fa-dog", "fas fa-draw-polygon", "fas fa-fish",
        "fas fa-flag-checkered", "fas fa-flask", "fas fa-glasses", "fas fa-hippo", "fas fa-ice-cream",
        "fas fa-kiwi-bird", "fas fa-landmark", "fas fa-microphone-alt", "fas fa-moon", "fas fa-paper-plane",
        "fas fa-pizza-slice", "fas fa-qrcode", "fas fa-ring", "fas fa-snowflake", "fas fa-solar-panel",
        "fas fa-space-shuttle", "fas fa-umbrella", "fas fa-user-astronaut",
        "fas fa-trophy", "fas fa-bell", "fas fa-book", "fas fa-bullseye", "fas fa-coins", "fas fa-archway",
        "fas fa-anchor", "fas fa-bolt", "fas fa-cube", "fas fa-fire", "fas fa-gift", "fas fa-heart",
        "fas fa-infinity", "fas fa-meteor", "fas fa-peace", "fas fa-seedling", "fas fa-wind", "fas fa-yin-yang"
    ];

    // ==================== 全局状态 ====================
    let currentLang = 'zh';
    let currentFolderId = null;
    let deleteMode = false;
    let editMode = false;
    let currentEditId = null;
    let sortable = null;
    let selectedItems = new Set();
    let deleteUndoSnapshot = null;     // 最近一次删除的快照，供「撤销」使用
    const UNDO_DELETE_WINDOW = 10000;  // 撤销有效期（毫秒）
    let isSorting = false;
    let pendingMoveData = null;
    let iconMap = new Map();
    let availableIcons = [];
    let usedIconSet = new Set();

    // 本地搜索相关
    let localSearchMode = true;
    let currentSearchKeyword = '';
    let searchHistory = [];
    let searchDebounceTimer = null;

    // 表单验证相关的 AbortController
    // 添加/编辑弹窗互斥，表单校验的 AbortController 共用一份，切模式时统一清掉
    let formAbortController = null;

// ==================== 图标持久化存储 ====================
function saveIconMap() {
    try {
        const obj = {};
        for (let [key, value] of iconMap) {
            obj[String(key)] = value;
        }
        localStorage.setItem(ICON_MAP_KEY, JSON.stringify(obj));
        mirrorSet(ICON_MAP_KEY, obj);
    } catch (e) {
        console.warn('保存图标映射失败:', e);
    }
}

function loadIconMap() {
    try {
        const saved = localStorage.getItem(ICON_MAP_KEY);
        if (saved) {
            const obj = JSON.parse(saved);
            const map = new Map();
            for (let key in obj) {
                map.set(String(key), obj[key]);
            }
            return map;
        }
    } catch (e) {
        console.warn('读取图标映射失败:', e);
    }
    return null;
}

function clearIconMap() {
    try {
        localStorage.removeItem(ICON_MAP_KEY);
    } catch (e) {}
    clearAllManualIcons();
    iconMap.clear();
    usedIconSet.clear();
    availableIcons = shuffleArray([...ICON_POOL]);
    mirrorSet(ICON_MAP_KEY, {});
}

// Fisher-Yates 洗牌：图标自动分配与快照恢复都用它，原来这段在两地各写了一遍
function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// ==================== 删除撤销 ====================
function restoreIconMapsFromSnapshot(iconObj, manualObj) {
    iconMap = new Map();
    usedIconSet = new Set();
    Object.keys(iconObj || {}).forEach(function(id) {
        const ic = iconObj[id];
        if (ICON_POOL.includes(ic)) {
            iconMap.set(String(id), ic);
            usedIconSet.add(ic);
        }
    });
    // 手动层要先落位，再算可用池：否则池子会把手动占用的图标也发出去
    manualIconMap = (manualObj && typeof manualObj === 'object') ? manualObj : {};
    saveManualIconMap();
    rebuildAvailableIcons();
    saveIconMap();
}

function undoLastDelete() {
    const snap = deleteUndoSnapshot;
    if (!snap) {
        showMessage(t('msgUndoExpired'), true);
        return;
    }
    if (Date.now() - snap.time > UNDO_DELETE_WINDOW) {
        deleteUndoSnapshot = null;
        showMessage(t('msgUndoExpired'), true);
        return;
    }
    if (!saveList(snap.items)) {
        showMessage(t('msgSaveFailed'), true);
        return;
    }
    restoreIconMapsFromSnapshot(snap.iconMap, snap.manual);
    currentFolderId = snap.folderId;
    deleteUndoSnapshot = null;
    refreshList();
    showMessage(t('msgUndoDone'), false);
}

function offerDeleteUndo(count) {
    showMessageWithAction(t('msgDeleted', { count: count }), t('undo'), undoLastDelete, 6000);
}

// ==================== 手动图标层（覆盖在自动图标之上） ====================
let manualIconMap = {};

function loadManualIconMap() {
    try {
        const raw = localStorage.getItem(MANUAL_ICON_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
        console.warn('读取手动图标失败:', e);
        return {};
    }
}

function saveManualIconMap() {
    try {
        localStorage.setItem(MANUAL_ICON_KEY, JSON.stringify(manualIconMap));
        return true;
    } catch (e) {
        console.warn('保存手动图标失败:', e);
        return false;
    }
}

function getManualIcon(id) {
    return manualIconMap[String(id)] || null;
}

function setManualIcon(id, entry) {
    manualIconMap[String(id)] = entry;
    saveManualIconMap();
    mirrorSet(MANUAL_ICON_KEY, JSON.parse(JSON.stringify(manualIconMap)));
    rebuildAvailableIcons();
}

function clearManualIcon(id) {
    const key = String(id);
    if (!(key in manualIconMap)) return;
    delete manualIconMap[key];
    saveManualIconMap();
    mirrorSet(MANUAL_ICON_KEY, JSON.parse(JSON.stringify(manualIconMap)));
    rebuildAvailableIcons();
}

function clearAllManualIcons() {
    manualIconMap = {};
    try { localStorage.removeItem(MANUAL_ICON_KEY); } catch (e) {}
    mirrorSet(MANUAL_ICON_KEY, {});
    rebuildAvailableIcons();
}

// 手动层占用的内置图标（只算还活着的卡片）：自动分配必须避开，
// 否则「A 卡手选了星星」之后，新加的卡照样可能被自动分到星星，两张卡撞在一起。
function getManuallyUsedIcons(excludeId) {
    const used = new Set();
    const ids = Object.keys(manualIconMap);
    if (ids.length === 0) return used;
    let alive = null;
    try {
        alive = new Set(getList().map(v => String(v.id)));
    } catch (e) {
        alive = null;   // 列表读不出来时不做存活过滤：宁可多避让，也不要撞图标
    }
    for (let id of ids) {
        const entry = manualIconMap[id];
        if (!entry || entry.type !== 'fa' || !ICON_POOL.includes(entry.value)) continue;
        if (alive && !alive.has(String(id))) continue;
        if (excludeId !== undefined && String(id) === String(excludeId)) continue;
        used.add(entry.value);
    }
    return used;
}

// availableIcons 的权威口径：ICON_POOL − 自动已用 − 手动占用。
// 手动选、清、全清、恢复快照之后都要重算，否则池子和真实占用会脱节。
function rebuildAvailableIcons() {
    const manualUsed = getManuallyUsedIcons();
    const free = ICON_POOL.filter(ic => !usedIconSet.has(ic) && !manualUsed.has(ic));
    const kept = availableIcons.filter(ic => free.indexOf(ic) > -1);
    const added = free.filter(ic => kept.indexOf(ic) === -1);
    availableIcons = shuffleArray(kept.concat(added));
}

// ==================== 图标系统初始化 ====================
function initIconSystem() {
    // 0. 手动图标覆盖层；顺手预热「默认地球图」签名，首屏就不用等探测
    manualIconMap = loadManualIconMap();
    // 首屏顺手把图标两层镜像进扩展存储：localStorage 被清后还有得救
    mirrorSet(MANUAL_ICON_KEY, manualIconMap);
    getDefaultFaviconSignature();

    // 1. 从 localStorage 加载已有的图标映射
    const savedMap = loadIconMap();
    if (savedMap && savedMap.size > 0) {
        iconMap = savedMap;
    } else {
        iconMap = new Map();
    }

    // 2. 重建 usedIconSet - 只包含 ICON_POOL 中存在的图标
    usedIconSet.clear();
    const keysToRemove = [];
    for (let [id, icon] of iconMap) {
        if (ICON_POOL.includes(icon)) {
            usedIconSet.add(icon);
        } else {
            keysToRemove.push(id);
        }
    }
    for (let id of keysToRemove) {
        iconMap.delete(id);
    }

    // 3. 计算剩余可用图标并打乱（自动层已用 + 手动层已选的都排除）
    rebuildAvailableIcons();

    // 4. 保存映射
    saveIconMap();
    

}

function assignIcon(id, fallbackName) {
    // 统一转为字符串
    const strId = String(id);
    
    // 1. 先检查内存中的 iconMap
    if (iconMap.has(strId)) {
        const icon = iconMap.get(strId);
        if (ICON_POOL.includes(icon)) {
            return icon;
        } else {
            iconMap.delete(strId);
            usedIconSet.delete(icon);
        }
    }

    // 2. 再次检查 localStorage（防止内存和存储不同步）
    const savedMap = loadIconMap();
    if (savedMap && savedMap.has(strId)) {
        const icon = savedMap.get(strId);
        if (ICON_POOL.includes(icon)) {
            iconMap.set(strId, icon);
            usedIconSet.add(icon);
            const idx = availableIcons.indexOf(icon);
            if (idx > -1) {
                availableIcons.splice(idx, 1);
            }
            saveIconMap();
            return icon;
        }
    }

    // 3. 需要分配新图标：手动层选走的先从候选池里剔掉（清掉手动时 rebuildAvailableIcons 会补回）
    const manualUsed = getManuallyUsedIcons();
    if (manualUsed.size > 0) {
        availableIcons = availableIcons.filter(ic => !manualUsed.has(ic));
    }
    if (availableIcons.length === 0) {
        let remaining = ICON_POOL.filter(ic => !usedIconSet.has(ic) && !manualUsed.has(ic));
        if (remaining.length === 0) {
            // 池子真的不够用了才允许复用；复用也不碰手动选走的那些
            usedIconSet.clear();
            remaining = ICON_POOL.filter(ic => !manualUsed.has(ic));
        }
        availableIcons = shuffleArray(remaining);
    }

    let chosen;
    if (fallbackName) {
        let hash = 0;
        for (let i = 0; i < fallbackName.length; i++) {
            hash = ((hash << 5) - hash) + fallbackName.charCodeAt(i);
            hash = hash & hash;
        }
        const index = Math.abs(hash) % availableIcons.length;
        chosen = availableIcons.splice(index, 1)[0];
    } else {
        chosen = availableIcons.pop();
    }

    usedIconSet.add(chosen);
    iconMap.set(strId, chosen);
    saveIconMap();
    return chosen;
}

function getDistinctIconForId(id, fallbackName) {
    return assignIcon(id, fallbackName);
}

// ==================== 卡片图标渲染（自动 / 手选 / 字母块） ====================
// Chrome 自带的 _favicon 会从浏览器图标缓存里取图，不联网、不走第三方服务；
// 需要 manifest 里的 "favicon" 权限。非扩展环境（jsdom 测试）返回空串，自动降级。
function getFaviconUrl(url) {
    if (!url || !/^https?:\/\//i.test(url)) return '';
    try {
        if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.getURL) return '';
        return chrome.runtime.getURL('/_favicon/?pageUrl=' + encodeURIComponent(url) + '&size=' + FAVICON_SIZE);
    } catch (e) {
        return '';
    }
}

// deferSrc：大书签量时先不写 src，等卡片接近视口再由 IntersectionObserver 补上，
// 避免 800 张卡一次性打 800 次 _favicon 请求（视口里其实只看得见几十张）
function buildFaviconImgHtml(url, fallbackClass, pageUrl, deferSrc) {
    const srcAttr = deferSrc ? ' data-src="' + escapeHtml(url) + '"' : ' src="' + escapeHtml(url) + '"';
    return '<img class="url-icon icon-favicon' + (deferSrc ? ' icon-favicon-pending' : '') + '"' +
        srcAttr +
        ' alt=""' +
        ' data-fallback-cls="' + escapeHtml(fallbackClass) + '"' +
        ' data-favicon-host="' + escapeHtml(getHostOfUrl(pageUrl || '')) + '"' +
        ' referrerpolicy="no-referrer">';
}

// Chrome 的 _favicon 对没有缓存图标的站点会返回同一张默认地球图，
// 这样所有「没取到真图标」的卡片会长得一模一样。这里用像素签名把这批认出来，
// 换回按名称分配的独立内置图标。
const FAVICON_SIG_CACHE = new Map(); // hostname -> 'real'
// 默认地球图往往意味着「Chrome 还没把这个站点的图标抓下来」，
// 所以换内置图标后再给一次后台复查机会，真图到了就换回来。
const FAVICON_RETRY_DELAYS = [1500, 4000];
const FAVICON_RETRY_HOSTS = new Set();
let faviconRetryBudget = 50;
const FAVICON_SEEN_SIGS = new Map(); // 签名 -> { host, img }，探测失败时用「不同站点同一张图」兜底
let faviconDefaultSigPromise = null;

function getHostOfUrl(url) {
    try {
        return new URL(url).hostname.toLowerCase();
    } catch (e) {
        return '';
    }
}

// Chrome 的图标缓存是按 origin（协议 + 主机 + 端口）存的，同一 origin 的卡片拿到的必然是同一张图。
// 去重时必须以 origin 为单位：端口不同 = 不同的应用，各自的图标要留着。
function getOriginOfUrl(url) {
    try {
        const u = new URL(url);
        return u.protocol + '//' + u.host.toLowerCase();
    } catch (e) {
        return '';
    }
}

// 8×8 缩略图的原始像素串，用来判断两张图标是不是同一张
function computeImageSignature(img) {
    try {
        const canvas = document.createElement('canvas');
        canvas.width = 8;
        canvas.height = 8;
        const ctx = canvas.getContext && canvas.getContext('2d');
        if (!ctx) return null; // jsdom 等无 canvas 环境：不判断，保持现状
        ctx.drawImage(img, 0, 0, 8, 8);
        const data = ctx.getImageData(0, 0, 8, 8).data;
        let sig = '';
        for (let i = 0; i < data.length; i++) sig += String.fromCharCode(data[i]);
        return sig;
    } catch (e) {
        return null; // canvas 被污染等情况：不判断
    }
}

// 全透明 / 全白空白图
function isBlankSignature(sig) {
    if (!sig) return false;
    for (let i = 0; i < sig.length; i++) {
        if (sig.charCodeAt(i) !== 0) return false;
    }
    return true;
}

function getDefaultFaviconSignature() {
    if (!faviconDefaultSigPromise) {
        faviconDefaultSigPromise = new Promise(function(resolve) {
            const probeUrl = getFaviconUrl(FAVICON_PROBE_PAGE);
            if (!probeUrl) {
                resolve(null);
                return;
            }
            const probe = new Image();
            probe.onload = function() {
                resolve(computeImageSignature(probe) || null);
            };
            probe.onerror = function() {
                resolve(null);
            };
            probe.src = probeUrl;
        });
    }
    return faviconDefaultSigPromise;
}

// 优先级：手动指定 > 该档默认（自动=站点图标→内置图标 / 手选=内置图标 / 字母块=首字母）
function buildCardIconHtml(item, iconMode, seenOrigins, deferSrc) {
    const manual = getManualIcon(item.id);
    if (manual) {
        if (manual.type === 'fa' && manual.value) {
            return '<i class="' + escapeHtml(manual.value) + ' url-icon"></i>';
        }
        if (manual.type === 'favicon') {
            const manualFavicon = getFaviconUrl(item.url);
            if (manualFavicon) {
                const fallback = iconMap.get(item.id) || getDistinctIconForId(item.id, item.name);
                return buildFaviconImgHtml(manualFavicon, isFolder(item) ? 'fas fa-folder' : fallback, item.url, deferSrc);
            }
        }
    }

    if (isFolder(item)) {
        return '<i class="fas fa-folder url-icon" style="color:#fbbf24;"></i>';
    }

    const iconClass = iconMap.get(item.id) || getDistinctIconForId(item.id, item.name);
    if (iconMode === 'manual') return '<i class="' + iconClass + ' url-icon"></i>';

    // auto：站点图标优先，取不到时由 onerror 回退到内置图标
    const faviconUrl = getFaviconUrl(item.url);
    if (faviconUrl) {
        // 同一 origin 只让排在前面的那张卡用站点图标；后面重复的用内置图标，
        // 否则十来张卡片长得一模一样（同一个 NAS 下的一排应用最典型）。
        const originKey = getOriginOfUrl(item.url);
        if (seenOrigins && originKey) {
            if (seenOrigins.has(originKey)) {
                return '<i class="' + iconClass + ' url-icon" title="' +
                    escapeHtml(t('iconSameOriginTip')) + '"></i>';
            }
            seenOrigins.add(originKey);
        }
        return buildFaviconImgHtml(faviconUrl, iconClass, item.url, deferSrc);
    }
    return '<i class="' + iconClass + ' url-icon"></i>';
}

// 图标校验：加载失败、空白图、或只是 Chrome 的默认地球图时，换成按名称分配的独立内置图标。
// 「默认地球图」是 Chrome 对没有图标缓存的站点统一返回的那张图，
// 不识别的话所有取不到真图标的卡片会长得一模一样。

function swapFaviconToFallback(img) {
    if (!img || !img.parentNode) return null;
    const fallback = document.createElement('i');
    fallback.className = (img.dataset.fallbackCls || 'fas fa-link') + ' url-icon';
    const src = img.getAttribute('src') || img.dataset.src;
    const host = img.dataset.faviconHost || '';
    img.parentNode.replaceChild(fallback, img);
    if (src && host) scheduleFaviconRetry(fallback, src, img.dataset.fallbackCls || 'fas fa-link', host, 0);
    return fallback;
}

function revealFavicon(img) {
    if (img && img.parentNode) img.classList.add('icon-favicon-ready');
}

// 单张图标的校验与回退：加载失败、空白图、或只是 Chrome 的默认地球图时，
// 换成按名称分配的独立内置图标。
function bindFaviconImage(img) {
    if (!img || img.dataset.faviconBound === '1') return;
    img.dataset.faviconBound = '1';

    img.addEventListener('error', function() { swapFaviconToFallback(img); });

    const validate = function() {
        if (!img.isConnected) return;
        if (img.naturalWidth <= 1 || img.naturalHeight <= 1) {
            swapFaviconToFallback(img);
            return;
        }
        const host = img.dataset.faviconHost || '';
        if (host && FAVICON_SIG_CACHE.get(host) === 'real') {
            revealFavicon(img);
            return;
        }
        getDefaultFaviconSignature().then(function(defaultSig) {
            if (!img.isConnected) return;
            const mine = computeImageSignature(img);
            if (!mine) { // canvas 不可用：不判断
                revealFavicon(img);
                return;
            }
            if (isBlankSignature(mine)) {
                swapFaviconToFallback(img);
                return;
            }
            if (defaultSig && mine === defaultSig) {
                swapFaviconToFallback(img);
                return;
            }
            if (!defaultSig) {
                // 探测图拿不到时的兜底：两个不同站点像素完全一致 ⇒ 这就是默认图
                const prev = FAVICON_SEEN_SIGS.get(mine);
                if (prev && prev.host !== host) {
                    if (prev.img && prev.img.isConnected) swapFaviconToFallback(prev.img);
                    swapFaviconToFallback(img);
                    return;
                }
                FAVICON_SEEN_SIGS.set(mine, { host: host, img: img });
            }
            if (host) FAVICON_SIG_CACHE.set(host, 'real');
            revealFavicon(img);
        }).catch(function() {
            revealFavicon(img);
        });
    };

    if (img.getAttribute('src') && img.complete) validate();
    else img.addEventListener('load', validate);
}

// 延迟取图标：卡片快滚到视口时才写 src，把一次 800 张的请求洪水收成「看得见的几十张」
function loadDeferredFavicon(img) {
    if (!img || !img.dataset.src) return null;
    const src = img.dataset.src;
    delete img.dataset.src;
    img.classList.remove('icon-favicon-pending');
    img.setAttribute('src', src);
    bindFaviconImage(img);
    return img;
}

function setupFaviconLazyLoad(container, deferred) {
    if (!container) return;
    const imgs = Array.prototype.slice.call(container.querySelectorAll('img.icon-favicon'));
    if (!imgs.length) return;

    const pending = imgs.filter(function(img) { return !!img.dataset.src; });
    const useObserver = deferred && pending.length > 0 && typeof IntersectionObserver !== 'undefined';

    if (!useObserver) {
        // 没开延迟、或环境不支持 IntersectionObserver（含 jsdom）：一次性加载，与旧行为一致
        imgs.forEach(loadDeferredFavicon);
        imgs.forEach(bindFaviconImage);
        setTimeout(function() { imgs.forEach(revealFavicon); }, 1000);
        return;
    }

    const io = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
            if (!entry.isIntersecting) return;
            io.unobserve(entry.target);
            loadDeferredFavicon(entry.target);
        });
    }, { rootMargin: '300px 0px' });

    pending.forEach(function(img) { io.observe(img); });
    imgs.forEach(function(img) { if (!img.dataset.src) bindFaviconImage(img); });

    // 保险：观察器没触发（视口算错、打印等）时别让已加载的图标一直隐形
    setTimeout(function() {
        imgs.forEach(function(img) { if (!img.dataset.src) revealFavicon(img); });
    }, 1500);
}


// 后台复查：内置图标先顶着，真图标抓到了再换回来（每个域名最多一条链，总量封顶）
function scheduleFaviconRetry(placeholder, faviconSrc, fallbackClass, host, attempt) {
    if (attempt >= FAVICON_RETRY_DELAYS.length) return;
    if (attempt === 0) {
        if (!host || FAVICON_RETRY_HOSTS.has(host) || faviconRetryBudget <= 0) return;
        FAVICON_RETRY_HOSTS.add(host);
        faviconRetryBudget--;
    }
    setTimeout(function() {
        if (!placeholder.parentNode) return; // 卡片已重渲染或删除
        const probe = new Image();
        probe.onload = function() {
            getDefaultFaviconSignature().then(function(defaultSig) {
                if (!placeholder.parentNode) return;
                const sig = defaultSig ? computeImageSignature(probe) : null;
                if (sig && defaultSig && sig !== defaultSig && !isBlankSignature(sig)) {
                    const real = document.createElement('img');
                    real.className = 'url-icon icon-favicon icon-favicon-ready';
                    real.src = faviconSrc;
                    real.alt = '';
                    real.setAttribute('data-fallback-cls', fallbackClass);
                    real.setAttribute('data-favicon-host', host);
                    real.setAttribute('referrerpolicy', 'no-referrer');
                    if (host) FAVICON_SIG_CACHE.set(host, 'real');
                    placeholder.parentNode.replaceChild(real, placeholder);
                } else {
                    scheduleFaviconRetry(placeholder, faviconSrc, fallbackClass, host, attempt + 1);
                }
            });
        };
        probe.onerror = function() {
            scheduleFaviconRetry(placeholder, faviconSrc, fallbackClass, host, attempt + 1);
        };
        probe.src = faviconSrc;
    }, FAVICON_RETRY_DELAYS[attempt]);
}

function syncIconMapWithItems(items) {
    const currentIds = new Set(items.map(i => String(i.id)));
    let needSave = false;
    // 回收时不能把手动层还占着的图标放回池子，否则等于自己给自己制造重复
    const manualUsed = getManuallyUsedIcons();

    // 移除已删除的图标映射
    for (let key of iconMap.keys()) {
        if (!currentIds.has(String(key))) {
            const icon = iconMap.get(key);
            usedIconSet.delete(icon);
            iconMap.delete(key);
            needSave = true;
            // 修复：检查是否已存在，避免重复添加；手动层占用的也不回收
            if (!availableIcons.includes(icon) && ICON_POOL.includes(icon) && !manualUsed.has(icon)) {
                availableIcons.push(icon);
            }
        }
    }
    if (needSave) {
        shuffleArray(availableIcons);
    }

    // 为新卡片分配图标（只针对 bookmark，folder 不需要图标）
    const needAssign = items.filter(item => !iconMap.has(String(item.id)) && !isFolder(item));
    for (let item of needAssign) {
        assignIcon(item.id, item.name);
    }

    if (needSave || needAssign.length > 0) {
        saveIconMap();
    }
}
    // ==================== 工具函数 ====================
    function escapeHtml(str) {
        if (str === null || str === undefined || str === '') return '';
        return String(str).replace(/[&<>"']/g, function(m) {
            if (m === '&') return '&amp;';
            if (m === '<') return '&lt;';
            if (m === '>') return '&gt;';
            if (m === '"') return '&quot;';
            return '&#39;';
        });
    }

    function extractDomain(url) {
        try {
            // 显示用域名：统一小写、去掉 www. 前缀，避免同一站点看起来像两个
            return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
        } catch (e) {
            return '';
        }
    }

    function generateId() {
        return Date.now() + Math.random() * 1000;
    }

    function isFolder(item) {
        return item && item.type === 'folder';
    }

    function normalizeParentId(item) {
        const result = { ...item };
        if (result.parentId !== undefined && result.parentId !== null && result.parentId !== '') {
            result.parentId = String(result.parentId);
        } else {
            delete result.parentId;
        }
        return result;
    }

    function hexToRgba(hex, alphaPercent) {
        hex = hex.replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + (alphaPercent / 100) + ')';
    }

    // ==================== 多语言 ====================

    function getLang() {
        // 支持 ?lang=en 这类显式指定，优先于本地保存
        try {
            const urlLang = new URLSearchParams(location.search).get('lang');
            if (urlLang === 'zh' || urlLang === 'en') {
                currentLang = urlLang;
                localStorage.setItem(LANG_KEY, urlLang);
                return urlLang;
            }
        } catch (e) {}
        const saved = localStorage.getItem(LANG_KEY);
        if (saved && (saved === 'zh' || saved === 'en')) {
            currentLang = saved;
            return saved;
        }
        const browserLang = navigator.language || navigator.userLanguage;
        currentLang = browserLang && browserLang.startsWith('zh') ? 'zh' : 'en';
        localStorage.setItem(LANG_KEY, currentLang);
        return currentLang;
    }

    function setLang(lang) {
        if (lang !== 'zh' && lang !== 'en') return;
        currentLang = lang;
        localStorage.setItem(LANG_KEY, currentLang);
        applyLanguage();
        updateLangButtons();
    }

function t(key, params) {
    if (typeof LANG_DATA === 'undefined') {
        console.warn('LANG_DATA not loaded yet, using key:', key);
        return key;
    }
    let text = (LANG_DATA[currentLang] && LANG_DATA[currentLang][key]) 
        ? LANG_DATA[currentLang][key] 
        : (LANG_DATA['zh'] && LANG_DATA['zh'][key]) 
            ? LANG_DATA['zh'][key] 
            : key;
    if (params) {
        for (let p in params) {
            text = text.replace(new RegExp('\\{' + p + '\\}', 'g'), params[p]);
        }
    }
    return text;
}

function applyLanguage() {
    // 动态更新 html 标签的 lang 属性
    if (document.documentElement) {
        document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en-US';
    }
    
    // 防御性检查：确保 LANG_DATA 已加载
    if (typeof LANG_DATA === 'undefined') {
        console.warn('LANG_DATA not loaded yet');
        return;
    }

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key && key !== 'deleteConfirmMsg') {
            el.innerHTML = t(key);
        }
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (key) el.placeholder = t(key);
    });
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        if (key) el.title = t(key);
    });
    document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
        const key = el.getAttribute('data-i18n-aria-label');
        if (key) el.setAttribute('aria-label', t(key));
    });
    // 版本号 / 更新日期统一取自 APP_CONFIG，避免多处硬编码漂移
    document.querySelectorAll('[data-app-version]').forEach(el => {
        if (el) el.textContent = 'v' + APP_CONFIG.version;
    });
    document.querySelectorAll('[data-app-date]').forEach(el => {
        if (el) el.textContent = APP_CONFIG.updateDate;
    });
    document.querySelectorAll('[data-app-author]').forEach(el => {
        if (el) el.textContent = t('appAuthor');
    });
    const titleEl = document.getElementById('pageTitle');
    if (titleEl) titleEl.textContent = t('pageTitle');

    updateSearchPlaceholder();
    updateFolderButtonText();
    updateEmptyState();
    updateFolderChildCounts();

    const appNameEl = document.querySelector('#aboutModal .about-version');
    if (appNameEl) appNameEl.textContent = t('appNameFull');
    updateDeleteConfirmMessage();
}

function updateDeleteConfirmMessage() {
        const deleteMsg = document.getElementById('deleteConfirmMsg');
        const count = document.getElementById('batchDeleteCount');
        if (deleteMsg && count) {
            deleteMsg.innerHTML = t('deleteConfirmPrefix') +
                '<span class="highlight-delete">' + count.innerText + '</span>' +
                t('deleteConfirmSuffix');
        }
    }

    function updateSearchPlaceholder() {
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            if (localSearchMode) {
                searchInput.placeholder = t('searchPlaceholderLocal') || '🔍 搜索本地卡片...';
            } else {
                const activeBtn = document.querySelector('.engine-btn.active');
                const engine = activeBtn ? activeBtn.dataset.engine : null;
                const engineName = engine ? t(engine) : null;
                searchInput.placeholder = engineName ? t('searchPlaceholder', { engine: engineName }) : t('searchPlaceholderDefault');
            }
        }
    }

    function updateFolderButtonText() {
        const addFolderBtn = document.getElementById('ctrlAddFolderBtn');
        if (!addFolderBtn) return;
        const span = addFolderBtn.querySelector('[data-i18n]');
        if (currentFolderId !== null) {
            if (span) span.textContent = t('home');
            addFolderBtn.title = t('home');
            addFolderBtn.classList.add('folder-home-mode');
            addFolderBtn.onclick = function(e) {
                e.stopPropagation();
                navigateToRoot();
            };
        } else {
            if (span) span.textContent = t('folder');
            addFolderBtn.title = t('folder');
            addFolderBtn.classList.remove('folder-home-mode');
            addFolderBtn.onclick = showAddFolderModal;
        }
    }

    function updateEmptyState() {
        const emptyMsg = document.querySelector('#urlList .empty-msg');
        if (emptyMsg) {
            if (currentSearchKeyword) {
                emptyMsg.innerHTML = t('searchNoResult', { keyword: escapeHtml(currentSearchKeyword) }) || '未找到与“' + escapeHtml(currentSearchKeyword) + '”相关的卡片';
            } else {
                emptyMsg.innerHTML = currentFolderId === null ? t('emptyRoot') : t('emptyFolder');
            }
        }
    }

    function updateLangButtons() {
        const langZhBtn = document.getElementById('langZhBtn');
        const langEnBtn = document.getElementById('langEnBtn');
        if (langZhBtn && langEnBtn) {
            langZhBtn.classList.toggle('active', currentLang === 'zh');
            langEnBtn.classList.toggle('active', currentLang === 'en');
        }
    }

    function updateIconModeButtons() {
        const mode = getSettings().iconMode || 'auto';
        const group = document.getElementById('iconModeGroup');
        if (!group) return;
        group.querySelectorAll('button[data-icon-mode]').forEach(function(btn) {
            btn.classList.toggle('active', btn.dataset.iconMode === mode);
        });
    }

    // ==================== 设置 ====================
    function getSettings() {
        const defaultSettings = {
            maxColumns: 14,
            oddColor: DEFAULT_ODD_COLOR,
            evenColor: DEFAULT_EVEN_COLOR,
            opacity: DEFAULT_OPACITY,
            rowGap: DEFAULT_ROW_GAP,
            colGap: DEFAULT_COL_GAP,
            fontSize: DEFAULT_FONT_SIZE,
            // 卡片图标：auto = 站点图标优先 / manual = 只用内置或手动图标
            iconMode: 'auto',
            // 主题：dark 深色（默认）/ light 亮色
            theme: 'dark',
            // 亮色档的卡片交替底色，单独存一套，避免切主题时把用户自选色冲掉
            lightOddColor: DEFAULT_LIGHT_ODD_COLOR,
            lightEvenColor: DEFAULT_LIGHT_EVEN_COLOR
        };
        const saved = localStorage.getItem(SETTINGS_KEY);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                const merged = { ...defaultSettings, ...parsed };
                // 已下线的档位（图标「字母块」、主题「跟随系统」）静默归位，避免按钮全不高亮
                if (merged.iconMode !== 'manual') merged.iconMode = 'auto';
                if (merged.theme !== 'light') merged.theme = 'dark';
                return merged;
            } catch (e) { return defaultSettings; }
        }
        return defaultSettings;
    }

    function saveSettings(settings) {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
            mirrorSet(SETTINGS_KEY, settings);
        } catch (e) {
            console.warn('保存设置失败:', e);
        }
    }

    function getBgSettings() {
        const defaultBgSettings = { bgImage: "" };
        const saved = localStorage.getItem(BG_SETTINGS_KEY);
        if (saved) {
            try { return { ...defaultBgSettings, ...JSON.parse(saved) }; } catch (e) { return defaultBgSettings; }
        }
        return defaultBgSettings;
    }

    function saveBgSettings(settings) {
        try {
            localStorage.setItem(BG_SETTINGS_KEY, JSON.stringify(settings));
            // 与书签/设置一致地镜像一份，否则清缓存后背景图找不回
            mirrorSet(BG_SETTINGS_KEY, settings);
            return true;
        } catch (e) {
            // 背景图以 base64 写入 localStorage，超出配额会抛错，这里显式反馈而不是静默失败
            console.warn('保存背景设置失败（可能超出本地存储配额）:', e);
            return false;
        }
    }

    function applyBackground() {
        const bgSettings = getBgSettings();
        document.body.style.backgroundImage = bgSettings.bgImage ? 'url("' + bgSettings.bgImage + '")' : "url('images/bg.webp')";
        document.body.style.backgroundSize = "cover";
        document.body.style.backgroundPosition = "center";
        document.body.style.backgroundRepeat = "no-repeat";
        document.body.style.backgroundAttachment = "fixed";
    }

    // ==================== 主题（深色 / 亮色 / 跟随系统） ====================
    function getThemeMode() {
        return getSettings().theme === 'light' ? 'light' : 'dark';
    }

    function resolveTheme() {
        return getThemeMode();
    }

    function isLightTheme() {
        return resolveTheme() === 'light';
    }

    function applyTheme() {
        const resolved = resolveTheme();
        try {
            document.documentElement.setAttribute('data-theme', resolved);
            if (document.body) document.body.classList.toggle('theme-light', resolved === 'light');
        } catch (e) { /* 无 DOM 的测试环境忽略 */ }
        return resolved;
    }

    function updateThemeButtons() {
        const mode = getThemeMode();
        const group = document.getElementById('themeGroup');
        if (!group) return;
        group.querySelectorAll('button[data-theme-mode]').forEach(function(btn) {
            btn.classList.toggle('active', btn.dataset.themeMode === mode);
        });
    }

    // 当前主题对应的交替底色字段名：深色写 oddColor/evenColor，亮色写 lightOddColor/lightEvenColor
    function colorFieldName(which) {
        const isOdd = which === 'odd';
        if (isLightTheme()) return isOdd ? 'lightOddColor' : 'lightEvenColor';
        return isOdd ? 'oddColor' : 'evenColor';
    }

    function getActiveColor(which) {
        const fallback = which === 'odd'
            ? (isLightTheme() ? DEFAULT_LIGHT_ODD_COLOR : DEFAULT_ODD_COLOR)
            : (isLightTheme() ? DEFAULT_LIGHT_EVEN_COLOR : DEFAULT_EVEN_COLOR);
        return getSettings()[colorFieldName(which)] || fallback;
    }

    // 打开某个文件夹下一层的全部书签（后台标签页；只开一层，不递归）
    function getFolderChildren(folderId, allItems) {
        const list = allItems || getList();
        return list.filter(function(v) { return String(v.parentId) === String(folderId); });
    }

    // 根目录下的直接子项：parentId 为空就是「没放进任何文件夹」
    function getRootChildren(allItems) {
        const list = allItems || getList();
        return list.filter(function(v) { return !v.parentId; });
    }

    function openAllInFolder(folderId, where) {
        // 传 null / undefined 表示根目录（主页），取根级书签；不展开子文件夹，
        // 否则在主页点一下可能瞬间开出上百个标签。
        const isRoot = (folderId === null || folderId === undefined);
        const children = isRoot ? getRootChildren() : getFolderChildren(folderId);
        const targets = children.filter(function(child) { return !isFolder(child) && child.url; });
        if (targets.length === 0) {
            showMessage(isRoot ? t('msgHomeOpenAllEmpty') : t('msgFolderOpenAllEmpty'), true);
            return 0;
        }
        targets.forEach(function(child) { openUrlIn(child.url, where || 'background'); });
        showMessage(t('msgFolderOpenedAll', { count: targets.length }), false);
        return targets.length;
    }

    function applyAllSettings() {
        const settings = getSettings();
        applyTheme();
        applyRowGapSetting(settings.rowGap);
        applyColGapSetting(settings.colGap);
        applyFontSizeSetting(settings.fontSize);
        applyMaxColumnsSetting(settings.maxColumns);
        applyRowColors();
        updateIconModeButtons();
        updateThemeButtons();
    }

    function applyMaxColumnsSetting(maxCol) {
        // 按容器实际可用宽度推算列数：任何分辨率下滑块都生效，且不会把卡片压到不可读
        const grid = document.getElementById('urlList');
        if (!grid) return;
        const settings = getSettings();
        const limit = Math.max(1, parseInt(maxCol, 10) || settings.maxColumns || 14);
        const gap = parseFloat(settings.colGap) || DEFAULT_COL_GAP;
        const minWidth = APP_CONFIG.MIN_CARD_WIDTH;
        const parent = grid.parentElement;
        const available = Math.max(
            (parent ? parent.clientWidth : 0) || grid.clientWidth || window.innerWidth,
            minWidth
        );
        const fit = Math.floor((available + gap) / (minWidth + gap));
        const columns = Math.max(1, Math.min(limit, fit));
        grid.style.gridTemplateColumns = 'repeat(' + columns + ', minmax(0, 1fr))';
        grid.dataset.columns = String(columns);
        return columns;
    }

    // 行距 / 列距 / 字号都靠一段动态 <style> 生效：先删同 id 的旧节点再插入新的，避免越攒越多
    function setDynamicStyle(styleId, cssText) {
        const existing = document.getElementById(styleId);
        if (existing) existing.remove();
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = cssText;
        document.head.appendChild(style);
    }

    function applyRowGapSetting(rowGap) {
        setDynamicStyle('dynamic-row-gap', '.url-grid { row-gap: ' + (rowGap || DEFAULT_ROW_GAP) + 'px !important; }');
    }

    function applyColGapSetting(colGap) {
        setDynamicStyle('dynamic-col-gap', '.url-grid { column-gap: ' + (colGap || DEFAULT_COL_GAP) + 'px !important; }');
    }

    function applyFontSizeSetting(fontSize) {
        setDynamicStyle('dynamic-font-size', '.url-name { font-size: ' + (fontSize || DEFAULT_FONT_SIZE) + 'rem !important; }');
    }

    function updateSetting(settingName, value) {
        const settings = getSettings();
        settings[settingName] = value;
        saveSettings(settings);
        applyAllSettings();
    }

    // 五个滑块行为一致：取值 → 更新旁边数字 → 落盘并应用
    function bindRangeSetting(slider, valueEl, settingName, format, parseInts) {
        if (!slider) return;
        slider.addEventListener('input', function(e) {
            const val = parseInts ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
            if (valueEl) valueEl.innerText = format(val);
            updateSetting(settingName, val);
        });
    }

    // 交替行颜色：写入 + 立即重绘，取色器与「恢复默认」共用同一份逻辑
    function setRowColor(name, color) {
        const settings = getSettings();
        settings[colorFieldName(name)] = color;
        saveSettings(settings);
        applyRowColors();
    }

    // ==================== 数据操作 ====================
    // 损坏原文另存：只保留最近几份，否则每损坏一次就往 localStorage 里压一份、永远不删
    const CORRUPT_BACKUP_PREFIX = 'bookList_corrupt_';
    const CORRUPT_BACKUP_KEEP = 3;
    let corruptedBackupKey = '';

    function pruneCorruptBackups() {
        try {
            const keys = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.indexOf(CORRUPT_BACKUP_PREFIX) === 0) keys.push(k);
            }
            // 后缀是 Date.now()，字典序即时间序，删最旧的
            keys.sort();
            for (let j = 0; j < keys.length - CORRUPT_BACKUP_KEEP; j++) localStorage.removeItem(keys[j]);
        } catch (e) {}
    }

    function getList() {
        const data = localStorage.getItem(STORAGE_KEY);
        if (!data) return [];
        try {
            const parsed = JSON.parse(data);
            if (!Array.isArray(parsed)) throw new Error('书签数据不是数组');
            return parsed.map(item => normalizeParentId(item));
        } catch (e) {
            // 一次渲染里 getList 会被调用好几次，只在第一次打详细日志，别把控制台刷满
            if (!corruptedBackupKey) console.error('读取数据失败:', e);
            else console.warn('读取数据失败：数据仍处于损坏状态（原文已备份）');
            // 关键：解析失败不能就这么返回空数组，否则下一次保存会把损坏但仍然存在的原文彻底覆盖掉。
            // 先把原文另存一份，保证事后还能人工抢救。
            if (!corruptedBackupKey) {
                try {
                    corruptedBackupKey = CORRUPT_BACKUP_PREFIX + Date.now();
                    localStorage.setItem(corruptedBackupKey, data);
                    pruneCorruptBackups();
                    console.warn('已备份损坏的书签原文到', corruptedBackupKey);
                } catch (err) {
                    corruptedBackupKey = '（备份失败：' + err.message + '）';
                }
            }
            return [];
        }
    }

    function saveList(arr) {
        try {
            const cleanData = arr.map(item => normalizeParentId(item));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanData));
            // 写成功说明数据已经正常：复位损坏标记，否则以后再损坏就再也不会另存原文了
            if (corruptedBackupKey) corruptedBackupKey = '';
            // 同步一份到扩展存储，浏览器清缓存后可自动找回
            mirrorSet(STORAGE_KEY, cleanData, true);
            return true;
        } catch (e) {
            console.error('保存数据失败:', e);
            return false;
        }
    }

    // 覆盖式替换列表（导入 / 云端恢复 / 撤销导入）后的统一收尾：
    // 图标映射跟着旧列表作废、回到根目录、退出搜索、重绘
    function replaceList(list) {
        clearIconMap();
        if (!saveList(list)) return false;
        currentFolderId = null;
        currentSearchKeyword = '';
        refreshList();
        return true;
    }

    function getCurrentItems(allItems, filterKeyword) {
        const items = allItems || getList();
        if (filterKeyword && filterKeyword.trim() !== '') {
            const keyword = filterKeyword.trim().toLowerCase();
            return items.filter(item => {
                if (isFolder(item)) {
                    return item.name.toLowerCase().includes(keyword);
                } else {
                    const nameMatch = item.name.toLowerCase().includes(keyword);
                    const urlMatch = item.url ? item.url.toLowerCase().includes(keyword) : false;
                    const domainMatch = item.domain ? item.domain.toLowerCase().includes(keyword) : false;
                    return nameMatch || urlMatch || domainMatch;
                }
            });
        }
        if (currentFolderId === null) {
            return items.filter(item => !item.parentId);
        }
        const targetId = String(currentFolderId);
        return items.filter(item => String(item.parentId) === targetId);
    }

    function getAllDescendantIds(parentId, allItems) {
        const items = allItems || getList();
        const ids = [];
        const stack = [String(parentId)];
        const visited = new Set();
        while (stack.length > 0) {
            const currentId = stack.pop();
            if (visited.has(currentId)) continue;
            visited.add(currentId);
            const children = items.filter(item => String(item.parentId) === currentId);
            for (let child of children) {
                const childId = String(child.id);
                if (!visited.has(childId)) {
                    ids.push(childId);
                    if (isFolder(child)) stack.push(childId);
                }
            }
        }
        return ids;
    }

    function addItem(item) {
        const list = getList();
        item.id = generateId();
        list.push(normalizeParentId(item));
        // 存储写失败（配额满 / 隐私模式）时返回 null，让调用方不要报“添加成功”
        return saveList(list) ? list : null;
    }

    function editItem(updatedItem) {
        const list = getList();
        const idx = list.findIndex(v => v.id === updatedItem.id);
        if (idx > -1) {
            const existing = list[idx];
            const updated = { ...existing, ...updatedItem };
            list[idx] = normalizeParentId(updated);
            if (!saveList(list)) return null;
        }
        return list;
    }

function deleteItems(ids) {
    // 删除前留一份快照，供随后的「撤销删除」使用
    deleteUndoSnapshot = {
        items: JSON.parse(JSON.stringify(getList())),
        folderId: currentFolderId,
        iconMap: Object.fromEntries(iconMap),
        manual: JSON.parse(JSON.stringify(manualIconMap)),
        time: Date.now()
    };
    let list = getList();
    let allIds = new Set();
    const idSet = new Set(ids.map(id => String(id)));
    for (let id of idSet) {
        allIds.add(id);
        const descendants = getAllDescendantIds(id, list);
        for (let did of descendants) allIds.add(String(did));
    }
    // 删除图标映射
    let needSave = false;
    for (let id of allIds) {
        if (iconMap.has(id)) {
            const icon = iconMap.get(id);
            usedIconSet.delete(icon);
            iconMap.delete(id);
            // 修复：检查是否已存在，避免重复添加
            if (!availableIcons.includes(icon) && ICON_POOL.includes(icon)) {
                availableIcons.push(icon);
            }
            needSave = true;
        }
    }
    // 清理手动图标覆盖层里的孤儿条目
    for (let id of allIds) {
        clearManualIcon(id);
    }
    if (needSave) {
        shuffleArray(availableIcons);
        saveIconMap();
    }
    list = list.filter(v => !allIds.has(String(v.id)));
    if (!saveList(list)) return null;
    return list;
}

    function getChildCount(folderId, allItems) {
        const items = allItems || getList();
        return items.filter(v => String(v.parentId) === String(folderId)).length;
    }

    // ==================== 搜索历史 ====================
    function loadSearchHistory() {
        try {
            const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    searchHistory = parsed.slice(0, MAX_HISTORY);
                    return;
                }
            }
        } catch (e) {}
        searchHistory = [];
    }

    function saveSearchHistory() {
        try {
            localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(searchHistory.slice(0, MAX_HISTORY)));
        } catch (e) {}
    }

    function addToHistory(keyword) {
        keyword = keyword.trim();
        if (!keyword) return;
        const idx = searchHistory.indexOf(keyword);
        if (idx > -1) {
            searchHistory.splice(idx, 1);
        }
        searchHistory.unshift(keyword);
        if (searchHistory.length > MAX_HISTORY) {
            searchHistory = searchHistory.slice(0, MAX_HISTORY);
        }
        saveSearchHistory();
    }

    // ==================== 本地搜索核心 ====================
    function performLocalSearch(keyword) {
        keyword = keyword.trim();
        currentSearchKeyword = keyword;
        if (keyword === '') {
            clearLocalSearch();
            return;
        }
        addToHistory(keyword);
        refreshList(keyword);
        closeSuggestions();
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            const wrapper = searchInput.closest('.search-wrapper');
            if (wrapper) wrapper.classList.add('has-text');
        }
    }

    function clearLocalSearch() {
        currentSearchKeyword = '';
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.value = '';
            const wrapper = searchInput.closest('.search-wrapper');
            if (wrapper) wrapper.classList.remove('has-text');
        }
        refreshList();
        closeSuggestions();
        updateSearchPlaceholder();
    }

    // 单条卡片的匹配得分：越小越靠前，null 表示不匹配
    // 0 名称完全相同 / 1 名称前缀 / 2 拼音首字母前缀 / 3 名称包含 / 4 拼音首字母包含 / 5 域名或网址包含
    function scoreItemForKeyword(item, kwLow) {
        const name = item.name || '';
        const nameLow = name.toLowerCase();
        let initials = '';
        try {
            if (typeof CscPinyin !== 'undefined' && CscPinyin.initials) initials = CscPinyin.initials(name);
        } catch (e) { initials = ''; }
        const isAscii = /^[a-z0-9]+$/.test(kwLow);
        if (nameLow === kwLow) return { score: 0, text: name };
        if (nameLow.indexOf(kwLow) === 0) return { score: 1, text: name };
        if (isAscii && initials && initials.indexOf(kwLow) === 0) return { score: 2, text: name };
        if (nameLow.indexOf(kwLow) > -1) return { score: 3, text: name };
        if (isAscii && initials && initials.indexOf(kwLow) > -1) return { score: 4, text: name };
        const domainLow = (item.domain || '').toLowerCase();
        const urlLow = (item.url || '').toLowerCase();
        if (domainLow && domainLow.indexOf(kwLow) > -1) {
            return { score: 5, text: item.domain, sub: name };
        }
        if (urlLow && urlLow.indexOf(kwLow) > -1) {
            return { score: 5, text: item.url, sub: name };
        }
        return null;
    }

    function getSuggestions(keyword, allItems) {
        if (!keyword || keyword.trim() === '') {
            return searchHistory.slice(0, 5).map(k => ({ type: 'history', text: k, sub: '' }));
        }
        const kw = keyword.trim().toLowerCase();
        const list = allItems || [];
        const folderLabel = '📁 ' + (currentLang === 'zh' ? '文件夹' : 'Folder');
        const scored = [];
        for (let idx = 0; idx < list.length; idx++) {
            const item = list[idx];
            const m = scoreItemForKeyword(item, kw);
            if (!m) continue;
            const sub = m.sub !== undefined ? m.sub : (isFolder(item) ? folderLabel : (item.domain || ''));
            scored.push({ item: item, score: m.score, text: m.text, sub: sub, order: idx });
        }
        // 先按得分、再按原始顺序：同名或同分时保持页面上的既有顺序，结果可预测
        scored.sort(function(a, b) { return a.score - b.score || a.order - b.order; });

        const matches = [];
        const seen = new Set();
        for (let i = 0; i < scored.length && matches.length < 5; i++) {
            const m = scored[i];
            const key = m.text + '|' + m.sub;
            if (seen.has(key)) continue;
            seen.add(key);
            matches.push({ type: 'card', text: m.text, sub: m.sub, item: m.item, score: m.score });
        }
        if (matches.length < 5) {
            for (let h of searchHistory) {
                if (h.toLowerCase().includes(kw) && !seen.has(h)) {
                    seen.add(h);
                    matches.push({ type: 'history', text: h, sub: '' });
                    if (matches.length >= 5) break;
                }
            }
        }
        return matches;
    }

    // ==================== 建议下拉UI ====================
    // 当前键盘高亮的建议项下标（-1 = 没有）
    let suggestionActiveIndex = -1;

    function getSuggestionEls() {
        const container = document.getElementById('searchSuggestions');
        if (!container) return [];
        return Array.prototype.slice.call(container.querySelectorAll('.suggestion-item'));
    }

    // 下拉开合时同步 combobox 的 aria 状态，读屏能知道面板开了还是关了
    function setSuggestionsExpanded(open) {
        const input = document.getElementById('searchInput');
        const container = document.getElementById('searchSuggestions');
        if (input) {
            input.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (!open) input.removeAttribute('aria-activedescendant');
        }
        if (container) container.setAttribute('aria-hidden', open ? 'false' : 'true');
        if (!open) suggestionActiveIndex = -1;
    }

    function setActiveSuggestion(index) {
        const els = getSuggestionEls();
        if (!els.length) {
            suggestionActiveIndex = -1;
            return;
        }
        if (index < 0) index = els.length - 1;
        if (index >= els.length) index = 0;
        suggestionActiveIndex = index;
        els.forEach(function(el, i) {
            el.classList.toggle('active', i === index);
            el.setAttribute('aria-selected', i === index ? 'true' : 'false');
        });
        const input = document.getElementById('searchInput');
        if (input) input.setAttribute('aria-activedescendant', els[index].id);
        if (els[index].scrollIntoView) els[index].scrollIntoView({ block: 'nearest' });
    }

    // 键盘回车 / 鼠标点选都走这里：优先调用行自己的动作
    function activateSuggestion(index) {
        const els = getSuggestionEls();
        const el = els[index];
        if (!el) return false;
        if (typeof el._activate === 'function') {
            el._activate();
            return true;
        }
        return false;
    }

    function createSuggestionRow(opts) {
        const div = document.createElement('div');
        div.className = 'suggestion-item' + (opts.className ? ' ' + opts.className : '');
        div.id = 'sugg-' + (opts.index || 0);
        div.setAttribute('role', 'option');
        div.setAttribute('aria-selected', 'false');
        div.tabIndex = -1;
        div.innerHTML = `
            <span class="suggestion-icon"><i class="${opts.icon || 'fas fa-link'}"></i></span>
            <span class="suggestion-text">${opts.textHtml}</span>
            <span class="suggestion-sub">${escapeHtml(opts.sub || '')}</span>
        `;
        div._activate = opts.onActivate;
        div.addEventListener('mousedown', function(e) {
            e.preventDefault();
            opts.onActivate();
        });
        return div;
    }

    function showSuggestions(suggestions) {
        const container = document.getElementById('searchSuggestions');
        if (!container) return;
        container.innerHTML = '';
        const inputEl = document.getElementById('searchInput');
        const keyword = inputEl ? inputEl.value.trim() : '';

        if (!suggestions || suggestions.length === 0) {
            // 输入框为空时（例如启动自动聚焦）不要弹出空面板
            if (!keyword) {
                container.classList.remove('show');
                setSuggestionsExpanded(false);
                return;
            }
            const empty = document.createElement('div');
            empty.className = 'suggestion-empty';
            empty.textContent = t('searchNoSuggestion') || '无匹配';
            container.appendChild(empty);
            // 没有本地结果也要让用户能一键用搜索引擎查下去
            container.appendChild(buildEngineSuggestionRow(keyword, 0));
            container.classList.add('show');
            setSuggestionsExpanded(true);
            return;
        }

        const hasHistory = suggestions.some(s => s.type === 'history');
        const hasCard = suggestions.some(s => s.type === 'card');
        let rowIndex = 0;

        const pickCard = function(s) {
            return function() {
                const input = document.getElementById('searchInput');
                if (input) {
                    input.value = s.text;
                    const wrapper = input.closest('.search-wrapper');
                    if (wrapper) wrapper.classList.add('has-text');
                    performLocalSearch(s.text);
                }
            };
        };

        if (hasCard) {
            suggestions.filter(s => s.type === 'card').forEach(function(s) {
                container.appendChild(createSuggestionRow({
                    icon: 'fas fa-link',
                    textHtml: highlightText(s.text, keyword),
                    sub: s.sub,
                    index: rowIndex++,
                    onActivate: pickCard(s)
                }));
            });
        }
        if (hasCard && hasHistory) {
            const divider = document.createElement('div');
            divider.className = 'suggestion-divider';
            container.appendChild(divider);
        }
        if (hasHistory) {
            suggestions.filter(s => s.type === 'history').forEach(function(s) {
                container.appendChild(createSuggestionRow({
                    icon: 'fas fa-clock',
                    textHtml: highlightText(s.text, keyword),
                    sub: t('history') || '历史',
                    index: rowIndex++,
                    onActivate: pickCard(s)
                }));
            });
        }

        const divider2 = document.createElement('div');
        divider2.className = 'suggestion-divider';
        container.appendChild(divider2);
        container.appendChild(buildEngineSuggestionRow(keyword, rowIndex++));

        container.classList.add('show');
        setSuggestionsExpanded(true);
        suggestionActiveIndex = -1;
    }

    // 下拉最后一行的「用百度搜索「关键词」」：本地没命中时也能继续往外搜
    function buildEngineSuggestionRow(keyword, index) {
        const engineName = t('baidu') || '百度';
        const row = createSuggestionRow({
            icon: 'fas fa-search',
            textHtml: escapeHtml(t('searchOnEngine', { engine: engineName, keyword: keyword }) || ('用' + engineName + '搜索「' + keyword + '」')),
            sub: '',
            className: 'suggestion-engine',
            index: index,
            onActivate: function() {
                const url = APP_CONFIG.SEARCH_ENGINES.baidu.url + encodeURIComponent(keyword);
                openUrlIn(url, 'tab');
                closeSuggestions();
            }
        });
        return row;
    }

    function closeSuggestions() {
        const container = document.getElementById('searchSuggestions');
        if (container) container.classList.remove('show');
        setSuggestionsExpanded(false);
    }

    function highlightText(text, keyword) {
        if (!keyword) return escapeHtml(text);
        const kw = keyword.trim();
        const idx = text.toLowerCase().indexOf(kw.toLowerCase());
        if (idx === -1) return escapeHtml(text);
        const before = escapeHtml(text.substring(0, idx));
        const match = escapeHtml(text.substring(idx, idx + kw.length));
        const after = escapeHtml(text.substring(idx + kw.length));
        return before + '<span class="highlight">' + match + '</span>' + after;
    }

    // ==================== 弹窗 ====================
// Toast 容器统一走这里：普通提示 polite（不打断读屏当前朗读），
// 单条错误再单独标 role="alert" 升级成 assertive
function ensureToastStack() {
    let stack = document.getElementById('toastStack');
    if (!stack) {
        stack = document.createElement('div');
        stack.id = 'toastStack';
        stack.className = 'toast-stack';
        stack.setAttribute('role', 'status');
        stack.setAttribute('aria-live', 'polite');
        stack.setAttribute('aria-atomic', 'false');
        document.body.appendChild(stack);
    }
    return stack;
}

function showMessage(msg, isError) {
    // 轻量 Toast：右上角浮层，不遮挡页面，可叠加，自动消失
    const stack = ensureToastStack();
    const toast = document.createElement('div');
    toast.className = 'toast' + (isError ? ' toast-error' : '');
    if (isError) {
        toast.setAttribute('role', 'alert');
        toast.setAttribute('aria-live', 'assertive');
    } else {
        toast.setAttribute('role', 'status');
    }
    toast.textContent = msg;
    stack.appendChild(toast);
    requestAnimationFrame(function() { toast.classList.add('show'); });
    const life = isError ? 4000 : 2000;
    setTimeout(function() {
        toast.classList.remove('show');
        setTimeout(function() {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 220);
    }, life);
    // 最多同时显示 4 条，避免堆满屏幕
    while (stack.children.length > 4) stack.removeChild(stack.firstChild);
}

// 带动作按钮的 Toast（如「撤销删除」），life 到期自动消失
function showMessageWithAction(msg, actionLabel, onAction, life) {
    const stack = ensureToastStack();
    const toast = document.createElement('div');
    toast.className = 'toast toast-action';
    toast.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.className = 'toast-text';
    text.textContent = msg;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-btn';
    btn.textContent = actionLabel;
    toast.appendChild(text);
    toast.appendChild(btn);
    stack.appendChild(toast);
    requestAnimationFrame(function() { toast.classList.add('show'); });

    let done = false;
    const dismiss = function() {
        if (done) return;
        done = true;
        toast.classList.remove('show');
        setTimeout(function() {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 220);
    };
    btn.addEventListener('click', function() {
        dismiss();
        if (typeof onAction === 'function') onAction();
    });
    setTimeout(dismiss, life || 6000);
    while (stack.children.length > 4) stack.removeChild(stack.firstChild);
}

// ==================== 遮罩点击判定 ====================
// 只有在遮罩上按下、又在遮罩上松开，才算「点了遮罩」。
// 否则在弹窗内拖选文字 / 拖滑块时把指针划到框外松开，click 的 target 会变成遮罩，
// 弹窗就被误关了（拖选文字即自动关闭的那个 bug）。
let backdropDownTarget = null;
document.addEventListener('mousedown', function(e) {
    backdropDownTarget = e.target;
}, true);

function isBackdropClick(e, overlay, downTarget) {
    return !!overlay && e.target === overlay && downTarget === overlay;
}

// ==================== 弹窗无障碍：焦点入场 / 焦点陷阱 / 关闭后归位 ====================
const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let modalTriggerElement = null;

function getFocusable(container) {
    if (!container) return [];
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(function(el) {
        return !el.hasAttribute('hidden') && el.getAttribute('aria-hidden') !== 'true';
    });
}

function getVisibleModal() {
    const modals = Array.from(document.querySelectorAll('.modal')).filter(function(el) {
        return el.style.display === 'flex';
    });
    return modals.length ? modals[modals.length - 1] : null;
}

function activateModal(modal) {
    if (!modal) return;
    if (!modalTriggerElement) modalTriggerElement = document.activeElement;
    if (!modal.hasAttribute('role')) modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    const focusables = getFocusable(modal);
    const target = focusables[0] || modal;
    setTimeout(function() { try { target.focus(); } catch (e) {} }, 30);
}

// 打开弹窗的唯一入口：显示 + 接管焦点，别再手写 display/activate 两行
function closeModalById(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.style.display = 'none';
    // 添加 / 修改弹窗自带表单校验，关掉时要 abort，否则监听器攒着不放
    if (id === 'addModal' || id === 'editModal') stopFormValidation();
}

function openModalById(id) {
    const modal = document.getElementById(id);
    if (!modal) return null;
    modal.style.display = 'flex';
    activateModal(modal);
    return modal;
}

// 表单校验的生存期：打开表单时挂上，切模式/关闭时统一 abort，避免监听器越挂越多
function stopFormValidation() {
    if (formAbortController) {
        formAbortController.abort();
        formAbortController = null;
    }
}

function startFormValidation(setup) {
    stopFormValidation();
    formAbortController = new AbortController();
    setup(formAbortController.signal);
}

// 动态建出来的弹窗（图标选择器、移动文件夹选择器）不在 index.html 里，
// 走这套登记表才能和固定弹窗一样按 Esc 关闭、关闭后把焦点还回去。
const dynamicModalStack = [];

function registerDynamicModal(overlay, closeFn) {
    const entry = { overlay: overlay, close: closeFn, prevFocus: document.activeElement };
    dynamicModalStack.push(entry);
    return entry;
}

function unregisterDynamicModal(entry) {
    const index = dynamicModalStack.indexOf(entry);
    if (index >= 0) dynamicModalStack.splice(index, 1);
    if (modalTriggerElement === entry.prevFocus) modalTriggerElement = null;
    const back = entry.prevFocus;
    if (back && back.isConnected && typeof back.focus === 'function') {
        try { back.focus(); } catch (e) {}
    }
}

// Esc 优先关最上层的动态弹窗；没有就交给固定弹窗那套逻辑
function closeTopDynamicModal() {
    const entry = dynamicModalStack[dynamicModalStack.length - 1];
    if (!entry) return false;
    entry.close();
    return true;
}

// 弹窗关掉后把焦点还给触发它的按钮，键盘/读屏用户不会丢失位置
function bindModalFocusReturn() {
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(function() {
        if (getVisibleModal()) return;
        const back = modalTriggerElement;
        modalTriggerElement = null;
        if (back && document.body.contains(back) && (!document.activeElement || document.activeElement === document.body)) {
            try { back.focus(); } catch (e) {}
        }
    });
    document.querySelectorAll('.modal').forEach(function(m) {
        observer.observe(m, { attributes: true, attributeFilter: ['style'] });
    });
}

// Tab 键在弹窗内循环，不会跑到背后的页面上
function bindModalFocusTrap() {
    document.addEventListener('keydown', function(e) {
        if (e.key !== 'Tab') return;
        const modal = getVisibleModal();
        if (!modal) return;
        const focusables = getFocusable(modal);
        if (!focusables.length) { e.preventDefault(); return; }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        const inside = modal.contains(active);
        if (e.shiftKey && (active === first || !inside)) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && (active === last || !inside)) {
            e.preventDefault();
            first.focus();
        }
    });
}

    // ==================== 确认弹窗 ====================
    let confirmCallback = null;
    let confirmCancelCallback = null;

    function showConfirm(title, text, onOk, onCancel) {
        const confirmModal = document.getElementById('confirmModal');
        if (!confirmModal) return;
        const titleEl = document.getElementById('confirmModalTitle');
        const textEl = document.getElementById('confirmModalText');
        if (titleEl) titleEl.textContent = title || t('tip');
        if (textEl) textEl.innerHTML = text || '';
        confirmCallback = onOk || null;
        confirmCancelCallback = onCancel || null;
        openModalById('confirmModal');
    }

    function hideConfirm() {
        closeModalById('confirmModal');
        confirmCallback = null;
        confirmCancelCallback = null;
    }

    // ==================== 选择模式 ====================
    function clearSelection() {
        selectedItems.clear();
        document.querySelectorAll('#urlList .url-card').forEach(card => card.classList.remove('selected-for-delete'));
        updateDeleteCount();
    }

    function exitAllModes() {
        if (deleteMode) deactivateDeleteMode();
        if (editMode) deactivateEditMode();
    }

    // ==================== 删除按钮计数 ====================
    function injectBadgeStyles() {
        const styleId = 'delete-badge-styles';
        if (document.getElementById(styleId)) return;
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            @keyframes badgePop { 0% { transform: scale(0.5); opacity: 0; } 70% { transform: scale(1.2); } 100% { transform: scale(1); opacity: 1; } }
            @keyframes badgeShrink { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(0); opacity: 0; } }
            .tool-btn { position: relative !important; }
            .delete-badge {
                position: absolute !important;
                top: -6px !important;
                right: -6px !important;
                background: #ef4444 !important;
                color: white !important;
                border-radius: 50% !important;
                font-size: 0.6rem !important;
                font-weight: bold !important;
                min-width: 18px !important;
                height: 18px !important;
                padding: 0 4px !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                border: 2px solid #1e293b !important;
                box-shadow: 0 2px 8px rgba(239, 68, 68, 0.4) !important;
                animation: badgePop 0.25s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
                z-index: 10 !important;
                pointer-events: none !important;
                font-family: system-ui, -apple-system, sans-serif !important;
                line-height: 1 !important;
            }
            .delete-badge.shrink { animation: badgeShrink 0.2s ease forwards !important; }
        `;
        document.head.appendChild(style);
    }

    function updateDeleteCount() {
        if (typeof updateBatchBar === 'function') updateBatchBar();
        const delBtn = document.getElementById('ctrlDeleteBtn');
        if (!delBtn) return;
        if (!delBtn.style.position || delBtn.style.position === 'static') delBtn.style.position = 'relative';
        const oldBadge = delBtn.querySelector('.delete-badge');
        if (oldBadge) {
            oldBadge.classList.add('shrink');
            setTimeout(() => { if (oldBadge.parentNode) oldBadge.remove(); }, 200);
        }
        const count = selectedItems.size;
        if (count > 0 && deleteMode) {
            setTimeout(() => {
                const existingBadge = delBtn.querySelector('.delete-badge');
                if (existingBadge) existingBadge.remove();
                const badge = document.createElement('span');
                badge.className = 'delete-badge';
                badge.textContent = count > 99 ? '99+' : count;
                delBtn.appendChild(badge);
            }, 50);
        }
    }

    // ==================== 删除模式 ====================
    function activateDeleteMode() {
        if (deleteMode) { executeDelete(); return; }
        deleteMode = true;
        editMode = false;
        clearSelection();
        updateBtnActiveState();
        injectBadgeStyles();
        updateDeleteCount();
        refreshList();
    }

    function deactivateDeleteMode() {
        deleteMode = false;
        clearSelection();
        updateBtnActiveState();
        updateDeleteCount();
        refreshList();
    }

    function executeDelete() {
        if (selectedItems.size === 0) {
            showMessage(t('msgSelectCardsToDelete'), true);
            return;
        }
        const countEl = document.getElementById('batchDeleteCount');
        if (countEl) countEl.innerText = selectedItems.size;
        const deleteMsg = document.getElementById('deleteConfirmMsg');
        if (deleteMsg) {
            deleteMsg.innerHTML = t('deleteConfirmPrefix') +
                '<span class="highlight-delete">' + selectedItems.size + '</span>' +
                t('deleteConfirmSuffix');
        }
        openModalById('batchDeleteModal');
    }

    function confirmBatchDelete() {
        const ids = Array.from(selectedItems);
        const count = ids.length;
        if (!deleteItems(ids)) {
            showMessage(t('msgSaveFailed'), true);
            return;
        }
        deactivateDeleteMode();
        refreshList();
        closeModalById('batchDeleteModal');
        updateDeleteCount();
        offerDeleteUndo(count);
    }

    // ==================== 浏览器级快捷键 ====================
    function focusSearchInput() {
        const input = document.getElementById('searchInput');
        if (!input) return;
        input.focus();
        input.select();
    }

    function handleNavCommand(command) {
        if (command === 'open-search') {
            focusSearchInput();
            return;
        }
        if (command === 'add-bookmark') {
            openAddModal();
            return;
        }
        if (command === 'toggle-select') {
            if (!deleteMode) {
                exitAllModes();
                activateDeleteMode();
                showMessage(t('msgSelectHint'), false);
                return;
            }
            if (selectedItems.size > 0) {
                executeDelete();
                return;
            }
            deactivateDeleteMode();
        }
    }

    function bindNavCommands() {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
            chrome.runtime.onMessage.addListener(function(msg) {
                if (!msg || msg.type !== 'csc-nav-command') return;
                handleNavCommand(msg.command);
            });
        }
        // 由后台带参数打开时，落地即执行一次
        try {
            const cmd = new URLSearchParams(window.location.search).get('cmd');
            if (cmd) {
                setTimeout(function() { handleNavCommand(cmd); }, 150);
            }
        } catch (e) {}
    }

    // ==================== 批量操作条（多选后出现） ====================
    function openSelectedItems() {
        const ids = Array.from(selectedItems);
        const allItems = getList();
        let opened = 0;
        ids.forEach(function(id) {
            const item = allItems.find(v => String(v.id) === String(id));
            if (!item || isFolder(item) || !item.url) return;
            openUrlIn(item.url, 'background');
            opened++;
        });
        if (opened > 0) showMessage(t('msgOpenedTabs', { count: opened }), false);
    }

    function moveSelectedToFolder() {
        const ids = Array.from(selectedItems).filter(function(id) {
            const item = getList().find(v => String(v.id) === String(id));
            return !!item && !isFolder(item);
        });
        if (!ids.length) {
            showMessage(t('msgNoBookmarkSelected'), true);
            return;
        }
        const allItems = getList();
        const exclude = [];
        allItems.filter(isFolder).forEach(function(f) {
            if (ids.indexOf(String(f.id)) > -1) {
                exclude.push(String(f.id));
                getAllDescendantIds(f.id, allItems).forEach(d => exclude.push(String(d)));
            }
        });
        showFolderPicker(function(targetId) {
            if (!targetId) return;
            let moved = 0;
            ids.forEach(function(id) {
                const item = getList().find(v => String(v.id) === String(id));
                if (!item || isFolder(item)) return;
                if (String(item.parentId || '') === String(targetId)) return;
                if (editItem({ ...item, parentId: String(targetId) })) moved++;
            });
            clearSelection();
            refreshList();
            showMessage(t('msgMoved', { count: moved }), false);
        }, exclude);
    }

    function updateBatchBar() {
        let bar = document.getElementById('batchBar');
        if (!deleteMode || selectedItems.size === 0) {
            if (bar) bar.remove();
            return;
        }
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'batchBar';
            bar.className = 'batch-bar';
            bar.setAttribute('role', 'toolbar');
            document.body.appendChild(bar);
        }
        bar.innerHTML = '<span class="batch-bar-count">' + escapeHtml(t('batchBarLabel', { count: selectedItems.size })) + '</span>' +
            '<button type="button" class="batch-bar-btn" data-batch="open"><i class="fas fa-external-link-alt"></i> ' + escapeHtml(t('batchOpen')) + '</button>' +
            '<button type="button" class="batch-bar-btn" data-batch="move"><i class="fas fa-folder-open"></i> ' + escapeHtml(t('batchMove')) + '</button>' +
            '<button type="button" class="batch-bar-btn batch-bar-danger" data-batch="delete"><i class="fas fa-trash"></i> ' + escapeHtml(t('delete')) + '</button>' +
            '<button type="button" class="batch-bar-btn" data-batch="cancel"><i class="fas fa-xmark"></i> ' + escapeHtml(t('batchCancel')) + '</button>';

        bar.querySelectorAll('[data-batch]').forEach(function(btn) {
            btn.addEventListener('click', function() {
                const action = btn.dataset.batch;
                if (action === 'open') openSelectedItems();
                else if (action === 'move') moveSelectedToFolder();
                else if (action === 'delete') executeDelete();
                else if (action === 'cancel') clearSelection();
            });
        });
    }

    // ==================== 编辑模式 ====================
    function activateEditMode() {
        editMode = true;
        deleteMode = false;
        clearSelection();
        updateBtnActiveState();
        refreshList();
    }

    function deactivateEditMode() {
        editMode = false;
        closeModalById('editModal');
        clearSelection();
        updateBtnActiveState();
        refreshList();
        stopFormValidation();
    }

    function updateBtnActiveState() {
        const editBtn = document.getElementById('ctrlEditBtn');
        const delBtn = document.getElementById('ctrlDeleteBtn');
        if (editBtn) editBtn.classList.toggle('active', editMode);
        if (delBtn) delBtn.classList.toggle('danger-active', deleteMode);
    }

    // ==================== 移入文件夹（拖拽） ====================
    function requestMoveToFolder(dragElement, folderElement) {
        if (!dragElement || !folderElement || dragElement === folderElement) return;
        const dragId = dragElement.dataset.id;
        const folderId = folderElement.dataset.id;
        if (!dragId || !folderId) return;

        const allItems = getList();
        const dragItem = allItems.find(v => String(v.id) === String(dragId));
        const folderItem = allItems.find(v => String(v.id) === String(folderId));
        if (!dragItem || !folderItem) {
            showMessage(t('msgCardOrFolderNotExist'), true);
            return;
        }
        if (!isFolder(folderItem)) {
            showMessage(t('msgTargetNotFolder'), true);
            return;
        }
        if (isFolder(dragItem)) {
            showMessage(t('msgCannotMoveFolder'), true);
            return;
        }
        if (String(dragItem.parentId) === String(folderId)) {
            showMessage(t('msgAlreadyInTarget'), false);
            return;
        }
        let parentId = folderItem.parentId;
        while (parentId) {
            if (String(parentId) === String(dragId)) {
                showMessage(t('msgCircularReference'), true);
                return;
            }
            const parent = allItems.find(v => v.id === parentId);
            parentId = parent ? parent.parentId : null;
        }

        pendingMoveData = {
            dragId, folderId,
            dragName: dragItem.name,
            folderName: folderItem.name,
            dragElement, folderElement
        };

        showConfirm(
            t('moveConfirm'),
            t('moveConfirmText', {
                dragName: '<span style="color:#60a5fa;">' + escapeHtml(dragItem.name) + '</span>',
                folderName: '<span style="color:#fbbf24;">' + escapeHtml(folderItem.name) + '</span>'
            }),
            executeMoveToFolder,
            cancelMoveToFolder
        );
    }

    function executeMoveToFolder() {
        if (!pendingMoveData) return;
        const { dragId, folderId } = pendingMoveData;
        let allItems = getList();
        const dragItem = allItems.find(v => String(v.id) === String(dragId));
        const folderItem = allItems.find(v => String(v.id) === String(folderId));
        if (!dragItem || !folderItem) {
            showMessage(t('msgCardOrFolderNotExist'), true);
            pendingMoveData = null;
            return;
        }
        dragItem.parentId = String(folderId);
        if (!saveList(allItems)) {
            showMessage(t('msgSaveFailed'), true);
            pendingMoveData = null;
            return;
        }
        if (pendingMoveData.dragElement) pendingMoveData.dragElement._movedToFolder = true;
        if (pendingMoveData.folderElement) {
            pendingMoveData.folderElement.style.borderColor = '';
            pendingMoveData.folderElement.style.boxShadow = '';
        }
        pendingMoveData = null;
        refreshList();
        setTimeout(updateFolderChildCounts, 100);
        setTimeout(initSortable, 200);
    }

    function cancelMoveToFolder() {
        pendingMoveData = null;
        document.querySelectorAll('.url-card.folder-card').forEach(card => {
            card.style.borderColor = '';
            card.style.boxShadow = '';
        });
    }

    // ==================== 更新文件夹子项计数 ====================
    function updateFolderChildCounts() {
        const allItems = getList();
        document.querySelectorAll('.url-card.folder-card').forEach(card => {
            const id = card.dataset.id;
            if (!id) return;
            const folder = allItems.find(v => String(v.id) === String(id));
            if (folder && isFolder(folder)) {
                const childCount = getChildCount(folder.id, allItems);
                const domainEl = card.querySelector('.folder-domain');
                if (domainEl) domainEl.textContent = t('folderCount', { count: childCount });
            }
        });
    }

// ==================== 统计更新 ====================
function updateStats() {
    const allItems = getList();
    const total = allItems.length;
    const bookmarks = allItems.filter(item => !isFolder(item)).length;
    const folders = allItems.filter(item => isFolder(item)).length;
    
    // 当前目录下的卡片数
    const currentItems = getCurrentItems(allItems, currentSearchKeyword);
    const currentCount = currentItems.length;
    
    const totalEl = document.getElementById('statTotal');
    const bookmarksEl = document.getElementById('statBookmarks');
    const foldersEl = document.getElementById('statFolders');
    const currentEl = document.getElementById('statCurrentCount');
    
    if (totalEl) {
        const oldVal = parseInt(totalEl.textContent) || 0;
        totalEl.textContent = total;
        if (oldVal !== total) animateStat(totalEl);
    }
    if (bookmarksEl) {
        const oldVal = parseInt(bookmarksEl.textContent) || 0;
        bookmarksEl.textContent = bookmarks;
        if (oldVal !== bookmarks) animateStat(bookmarksEl);
    }
    if (foldersEl) {
        const oldVal = parseInt(foldersEl.textContent) || 0;
        foldersEl.textContent = folders;
        if (oldVal !== folders) animateStat(foldersEl);
    }
    if (currentEl) {
        const oldVal = parseInt(currentEl.textContent) || 0;
        currentEl.textContent = currentCount;
        if (oldVal !== currentCount) animateStat(currentEl);
    }
    
    // 更新徽章（显示总数）
    updateStatsBadge(total);
}

function animateStat(el) {
    if (!el) return;
    el.classList.remove('pop');
    // 强制回流触发动画
    void el.offsetWidth;
    el.classList.add('pop');
}

function updateStatsBadge(total) {
    const badge = document.getElementById('statsBadge');
    if (!badge) return;
    if (total > 0) {
        badge.textContent = total > 99 ? '99+' : total;
        badge.style.display = 'block';  // 显示数字
    } else {
        badge.textContent = '0';
        badge.style.display = 'block';  // 始终显示，但为0时显示0
    }
}

// ==================== 统计面板控制 ====================
let statsCloseTimer = null;

function initStatsControl() {
    const toggle = document.getElementById('statsToggle');
    const content = document.getElementById('statsContent');
    const statsFloat = document.getElementById('statsFloat');
    
    if (!toggle || !content || !statsFloat) return;
    
    // 默认关闭
    content.classList.remove('show');
    clearStatsCloseTimer();
    
    // ===== 鼠标悬停控制 =====
    // 鼠标进入按钮或面板时打开
    statsFloat.addEventListener('mouseenter', function() {
        content.classList.add('show');
        clearStatsCloseTimer();
    });
    
    // 鼠标离开按钮和面板时，延迟关闭（给用户时间移入面板）
    statsFloat.addEventListener('mouseleave', function() {
        // 延迟一点点关闭，防止鼠标从按钮移到面板时闪烁
        startStatsCloseTimer(300);
    });
    
    // ===== 点击按钮切换 =====
    toggle.addEventListener('click', function(e) {
        e.stopPropagation();
        content.classList.toggle('show');
        if (content.classList.contains('show')) {
            clearStatsCloseTimer();
        } else {
            clearStatsCloseTimer();
        }
    });
    
    // 鼠标在面板上悬停时保持打开
    content.addEventListener('mouseenter', function() {
        clearStatsCloseTimer();
    });
    
    content.addEventListener('mouseleave', function() {
        // 鼠标离开面板后，如果鼠标不在按钮上，延迟关闭
        if (!statsFloat.matches(':hover')) {
            startStatsCloseTimer(300);
        }
    });
}

function startStatsCloseTimer(delay) {
    clearStatsCloseTimer();
    statsCloseTimer = setTimeout(function() {
        const content = document.getElementById('statsContent');
        if (content) {
            content.classList.remove('show');
        }
        statsCloseTimer = null;
    }, delay || 5000);
}

function clearStatsCloseTimer() {
    if (statsCloseTimer) {
        clearTimeout(statsCloseTimer);
        statsCloseTimer = null;
    }
}

    // ==================== 行颜色应用 ====================
    function applyRowColors() {
        const allCards = document.querySelectorAll('#urlList .url-card');
        if (allCards.length === 0) return;
        const settings = getSettings();
        // 用真实渲染列数分组，避免配色带与视觉行错位
        const gridEl = document.getElementById('urlList');
        const renderedCols = gridEl ? parseInt(gridEl.dataset.columns, 10) : 0;
        const groupSize = renderedCols > 0 ? renderedCols : (settings.maxColumns || 14);
        const opacity = settings.opacity;
        // 深色 / 亮色各有一套交替底色，取当前主题那一套
        const oddColorRgba = hexToRgba(getActiveColor('odd'), opacity);
        const evenColorRgba = hexToRgba(getActiveColor('even'), opacity);
        for (let i = 0; i < allCards.length; i++) {
            const card = allCards[i];
            const groupIndex = Math.floor(i / groupSize);
            card.style.backgroundColor = groupIndex % 2 === 0 ? oddColorRgba : evenColorRgba;
            card.classList.toggle('group-odd', groupIndex % 2 === 0);
            card.classList.toggle('group-even', groupIndex % 2 !== 0);
        }
    }

    // ==================== 拖拽排序 ====================
    function initSortable() {
        // 网格容器本身不会被替换，绑定一次即可复用，避免每次渲染重建
        if (sortable) return;
        const grid = document.getElementById('urlList');
        if (!grid) return;

        let hoverTimer = null;
        let hoverTarget = null;
        let dragItem = null;

        sortable = new Sortable(grid, {
            animation: 200,
            draggable: '.url-card',
            ghostClass: 'sortable-ghost',
            forceFallback: true,
            onStart: function(evt) {
                dragItem = evt.item;
                hoverTarget = null;
                if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
            },
            onMove: function(evt) {
                const target = evt.related;
                if (target && target.classList && target.classList.contains('folder-card')) {
                    if (hoverTarget !== target) {
                        hoverTarget = target;
                        if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
                        target.style.borderColor = '#60a5fa';
                        target.style.boxShadow = '0 0 20px rgba(96, 165, 250, 0.6)';
                        hoverTimer = setTimeout(function() {
                            requestMoveToFolder(dragItem, target);
                            hoverTimer = null;
                        }, APP_CONFIG.MOVE_HOVER_DELAY);
                    }
                } else {
                    if (hoverTarget) {
                        hoverTarget.style.borderColor = '';
                        hoverTarget.style.boxShadow = '';
                        hoverTarget = null;
                    }
                    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
                }
                return true;
            },
            onEnd: function(evt) {
                if (hoverTarget) {
                    hoverTarget.style.borderColor = '';
                    hoverTarget.style.boxShadow = '';
                    hoverTarget = null;
                }
                if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
                if (dragItem && dragItem._movedToFolder) {
                    dragItem._movedToFolder = false;
                    dragItem = null;
                    return;
                }
                if (isSorting) return;
                isSorting = true;
                try {
                    const currentCards = document.querySelectorAll('.url-card');
                    const allItems = getList();
                    const newOrder = [];
                    const seenIds = new Set();
                    currentCards.forEach(card => {
                        const id = card.dataset.id;
                        if (!id) return;
                        const found = allItems.find(v => String(v.id) === String(id));
                        if (found && !seenIds.has(String(id))) {
                            newOrder.push(found);
                            seenIds.add(String(id));
                        }
                    });
                    if (newOrder.length > 0) {
                        let otherItems;
                        if (currentFolderId === null) {
                            otherItems = allItems.filter(v => v.parentId && v.parentId !== '' && v.parentId !== null);
                        } else {
                            otherItems = allItems.filter(v => String(v.parentId) !== String(currentFolderId));
                        }
                        const mergedItems = [...otherItems];
                        const mergedIds = new Set(mergedItems.map(v => String(v.id)));
                        for (let item of newOrder) {
                            if (!mergedIds.has(String(item.id))) {
                                mergedItems.push(item);
                                mergedIds.add(String(item.id));
                            }
                        }
                        if (!saveList(mergedItems)) showMessage(t('msgSaveFailed'), true);
                    }
                } catch (e) { console.error('排序错误:', e); }
                isSorting = false;
                dragItem = null;
            }
        });
    }

    // ==================== 右键菜单功能 ====================
    let contextMenu = null;

    function createContextMenu() {
        const menu = document.createElement('div');
        menu.id = 'customContextMenu';
        menu.className = 'custom-context-menu';
        document.body.appendChild(menu);
        return menu;
    }

    function showContextMenu(items, x, y) {
        if (!contextMenu) contextMenu = createContextMenu();
        contextMenu.innerHTML = '';
        items.forEach(item => {
            const btn = document.createElement('button');
            btn.textContent = item.label;
            btn.addEventListener('mouseenter', () => { btn.style.background = 'rgba(59,130,246,0.15)'; });
            btn.addEventListener('mouseleave', () => { btn.style.background = 'transparent'; });
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                hideContextMenu();
                if (item.action) item.action();
            });
            contextMenu.appendChild(btn);
        });
        let left = x, top = y;
        const menuWidth = 200, menuHeight = items.length * 36 + 12;
        if (left + menuWidth > window.innerWidth) left = window.innerWidth - menuWidth - 10;
        if (top + menuHeight > window.innerHeight) top = window.innerHeight - menuHeight - 10;
        contextMenu.style.left = left + 'px';
        contextMenu.style.top = top + 'px';
        contextMenu.style.display = 'block';
    }

    function hideContextMenu() {
        if (contextMenu) contextMenu.style.display = 'none';
    }

    document.addEventListener('click', function(e) {
        if (contextMenu && contextMenu.style.display === 'block') {
            if (!contextMenu.contains(e.target)) {
                hideContextMenu();
            }
        }
    });

    // ==================== 右键菜单操作函数 ====================
    function copyUrl(url) {
        navigator.clipboard.writeText(url).then(() => {
            showMessage(t('msgCopySuccess'), false);
        }).catch(() => {
            showMessage(t('msgCopyFailed') || '⚠️ 复制失败', true);
        });
    }

    // 编辑弹窗只有一个入口：右键菜单、左键点卡片都走这里（原来是两份各 20 行的复制品）
    function openEditModalForItem(item) {
        if (!item) { showMessage(t('msgCardNotExist'), true); return; }
        currentEditId = item.id;
        const targetName = document.getElementById('editTargetName');
        if (targetName) targetName.innerText = item.name;
        const nameEl = document.getElementById('editName');
        if (nameEl) nameEl.value = item.name;
        const urlEl = document.getElementById('editUrl');
        if (urlEl) urlEl.value = item.url || '';
        const urlGroup = document.getElementById('editUrlGroup');
        if (urlGroup) urlGroup.style.display = isFolder(item) ? 'none' : 'block';
        startFormValidation(setupEditFormValidation);
        if (editFormValidators) editFormValidators.reset();
        openModalById('editModal');
    }

    function editCardById(id) {
        const allItems = getList();
        openEditModalForItem(allItems.find(v => String(v.id) === String(id)));
    }

    function deleteCardWithConfirm(id) {
        const allItems = getList();
        const item = allItems.find(v => String(v.id) === String(id));
        if (!item) return;
        const isFolderItem = isFolder(item);
        const msg = isFolderItem ? t('msgDeleteFolderConfirm') : t('msgDeleteSingleConfirm');
        showConfirm(t('confirmDelete'), msg, function() {
            if (!deleteItems([id])) {
                showMessage(t('msgSaveFailed'), true);
                return;
            }
            refreshList();
            if (deleteMode) deactivateDeleteMode();
            if (editMode) deactivateEditMode();
            offerDeleteUndo(1);
        });
    }

    function showFolderPicker(callback, excludeIds = []) {
        const allItems = getList();
        const folders = allItems.filter(item => isFolder(item) && !excludeIds.includes(String(item.id)));
        if (folders.length === 0) {
            showMessage(t('msgNoFolderToMove'), true);
            return;
        }
        const overlay = document.createElement('div');
        overlay.className = 'modal';
        overlay.style.display = 'flex';
        overlay.style.zIndex = '10000';
        const content = document.createElement('div');
        content.className = 'modal-content';
        content.style.maxWidth = '400px';
        content.innerHTML = `
            <div class="modal-header"><h3>${t('selectFolder')}</h3></div>
            <div class="modal-body">
                <div class="input-group">
                    <label>${t('targetFolder')}</label>
                    <select id="folderSelect" class="folder-select">
                        ${folders.map(f => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="modal-buttons">
                <button class="modal-btn cancel-btn" id="folderPickerCancel">${t('cancel')}</button>
                <button class="modal-btn confirm-btn" id="folderPickerConfirm">${t('confirm')}</button>
            </div>
        `;
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', t('selectFolder'));
        overlay.appendChild(content);
        document.body.appendChild(overlay);
        activateModal(overlay);
        const cancelBtn = content.querySelector('#folderPickerCancel');
        const confirmBtn = content.querySelector('#folderPickerConfirm');
        const select = content.querySelector('#folderSelect');
        let modalEntry = null;
        const close = () => {
            overlay.remove();
            unregisterDynamicModal(modalEntry);
        };
        modalEntry = registerDynamicModal(overlay, close);
        cancelBtn.addEventListener('click', close);
        confirmBtn.addEventListener('click', () => {
            const selectedId = select.value;
            if (selectedId) {
                callback(selectedId);
            }
            close();
        });
        let pickerDownOnBackdrop = false;
        overlay.addEventListener('mousedown', (e) => {
            pickerDownOnBackdrop = (e.target === overlay);
        });
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay && pickerDownOnBackdrop) close();
            pickerDownOnBackdrop = false;
        });
    }

    function moveCardToFolder(id) {
        const allItems = getList();
        const card = allItems.find(v => String(v.id) === String(id));
        if (!card || isFolder(card)) return;
        const exclude = [];
        if (card.parentId) exclude.push(String(card.parentId));
        showFolderPicker(function(targetId) {
            if (!targetId) return;
            if (String(targetId) === String(card.parentId)) {
                showMessage(t('msgAlreadyInTarget'), false);
                return;
            }
            const target = allItems.find(v => String(v.id) === String(targetId));
            if (!target || !isFolder(target)) {
                showMessage(t('msgTargetNotFolder'), true);
                return;
            }
            const updated = { ...card, parentId: String(targetId) };
            if (!editItem(updated)) {
                showMessage(t('msgSaveFailed'), true);
                return;
            }
            refreshList();
        }, exclude);
    }

    function moveCardOutOfFolder(id) {
        const allItems = getList();
        const card = allItems.find(v => String(v.id) === String(id));
        if (!card || isFolder(card)) {
            showMessage(t('msgCardNotExist'), true);
            return;
        }
        if (!card.parentId) {
            showMessage(t('msgAlreadyInRoot'), false);
            return;
        }
        const parentId = card.parentId;
        showConfirm(t('moveOutConfirmTitle'), t('msgMoveOutConfirm', { name: escapeHtml(card.name) }), function() {
            const list = getList();
            const idx = list.findIndex(v => String(v.id) === String(id));
            if (idx === -1) {
                showMessage(t('msgCardNotExist'), true);
                return;
            }
            const updated = { ...list[idx] };
            delete updated.parentId;
            list.splice(idx, 1);
            list.push(updated);
            if (saveList(list)) {
                if (currentFolderId !== null && String(currentFolderId) === String(parentId)) {
                    navigateToRoot();
                } else {
                    refreshList();
                }
                setTimeout(() => refreshList(), 50);
            } else {
                showMessage(t('msgMoveOutFailed'), true);
            }
        });
    }

    // ==================== 打开方式 ====================
    // 左键 = 新前台标签；Ctrl/Cmd + 左键、中键 = 后台标签；Shift + 左键 = 新窗口
    function openUrlIn(url, where) {
        if (!url) return;
        where = where || 'tab';
        const hasTabs = (typeof chrome !== 'undefined') && chrome.tabs && chrome.tabs.create;
        if (where === 'window') {
            if (typeof chrome !== 'undefined' && chrome.windows && chrome.windows.create) {
                chrome.windows.create({ url: url });
                return;
            }
            window.open(url, '_blank');
            return;
        }
        if (where === 'background') {
            if (hasTabs) { chrome.tabs.create({ url: url, active: false }); return; }
            window.open(url, '_blank');
            return;
        }
        if (hasTabs) { chrome.tabs.create({ url: url, active: true }); return; }
        window.open(url, '_blank');
    }

    function openUrlFromEvent(url, e) {
        if (e && e.shiftKey) return openUrlIn(url, 'window');
        if (e && (e.ctrlKey || e.metaKey || e.button === 1)) return openUrlIn(url, 'background');
        return openUrlIn(url, 'tab');
    }

    function getContextMenuItems(item, allItems) {
        const isFolderItem = isFolder(item);
        const isInFolder = currentFolderId !== null;
        const items = [];
        if (isFolderItem) {
            items.push({ label: t('openFolder'), action: () => navigateToFolder(item.id) });
            // 一次把该文件夹下一层书签全部丢到后台标签页
            items.push({ label: t('openFolderAll'), action: () => openAllInFolder(item.id, 'background') });
            items.push({ label: t('pickIcon'), action: () => showIconPicker(item.id) });
            items.push({ label: t('edit'), action: () => editCardById(item.id) });
            items.push({ label: t('delete'), action: () => deleteCardWithConfirm(item.id) });
        } else {
            items.push({ label: t('open'), action: () => openUrlIn(item.url, 'tab') });
            items.push({ label: t('openInBackground'), action: () => openUrlIn(item.url, 'background') });
            items.push({ label: t('copy'), action: () => copyUrl(item.url) });
            items.push({ label: t('pickIcon'), action: () => showIconPicker(item.id) });
            items.push({ label: t('edit'), action: () => editCardById(item.id) });
            items.push({ label: t('delete'), action: () => deleteCardWithConfirm(item.id) });
            if (isInFolder) {
                items.push({ label: t('moveOutToRoot'), action: () => moveCardOutOfFolder(item.id) });
            } else {
                items.push({ label: t('moveToFolder'), action: () => moveCardToFolder(item.id) });
            }
        }
        return items;
    }

    // ==================== 图标选择器 ====================
    // 除当前卡片外，其他卡片已经手动占用的内置图标：cls -> { id, name }。
    // 只统计手动层：自动分配是哈希算的、数量还多，算进去会把图标库清空。
    function getManualIconUsageExcept(excludeId) {
        const used = new Map();
        const alive = new Map(getList().map(function(v) { return [String(v.id), v]; }));
        Object.keys(manualIconMap).forEach(function(id) {
            const entry = manualIconMap[id];
            if (!entry || entry.type !== 'fa' || !ICON_POOL.includes(entry.value)) return;
            if (!alive.has(String(id))) return;          // 卡片已删，图标算释放
            if (String(id) === String(excludeId)) return; // 当前卡片自己那个继续显示
            if (!used.has(entry.value)) {
                used.set(entry.value, { id: String(id), name: (alive.get(String(id)) || {}).name || '' });
            }
        });
        return used;
    }

    function showIconPicker(itemId) {
        const item = getList().find(v => String(v.id) === String(itemId));
        if (!item) {
            showMessage(t('msgCardNotExist'), true);
            return;
        }

        const manual = getManualIcon(item.id);
        const hasFavicon = !!getFaviconUrl(item.url);

        const overlay = document.createElement('div');
        overlay.className = 'modal icon-picker-modal';
        overlay.style.display = 'flex';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', t('pickIconTitle'));

        const content = document.createElement('div');
        content.className = 'modal-content icon-picker-content';
        content.innerHTML =
            '<div class="modal-header">' +
                '<h3>' + escapeHtml(t('pickIconTitle')) + '</h3>' +
                '<p class="icon-picker-target">' + escapeHtml(item.name || '') + '</p>' +
            '</div>' +
            '<div class="modal-body">' +
                '<div class="icon-picker-actions">' +
                    '<button type="button" class="settings-action-btn" id="iconPickSite"' + (hasFavicon ? '' : ' disabled') + '>' + escapeHtml(t('iconUseSite')) + '</button>' +
                    '<button type="button" class="settings-action-btn" id="iconPickReset">' + escapeHtml(t('iconResetAuto')) + '</button>' +
                    '<button type="button" class="settings-action-btn" id="iconPickResetAll">' + escapeHtml(t('iconResetAll')) + '</button>' +
                '</div>' +
                '<div class="icon-picker-hint">' + escapeHtml(t('iconPickHint')) + '</div>' +
                '<div class="icon-picker-grid" role="group" aria-label="' + escapeHtml(t('pickIconTitle')) + '"></div>' +
            '</div>' +
            '<div class="modal-buttons">' +
                '<button type="button" class="modal-btn cancel-btn" id="iconPickClose">' + escapeHtml(t('cancel')) + '</button>' +
            '</div>';

        overlay.appendChild(content);
        document.body.appendChild(overlay);

        let modalEntry = null;
        const close = function() {
            overlay.remove();
            unregisterDynamicModal(modalEntry);
        };
        modalEntry = registerDynamicModal(overlay, close);
        const applyAndClose = function(entry, message) {
            if (entry) setManualIcon(item.id, entry);
            else clearManualIcon(item.id);
            refreshList();
            close();
            if (message) showMessage(message, false);
        };

        const grid = content.querySelector('.icon-picker-grid');
        const currentFa = (manual && manual.type === 'fa') ? manual.value : '';
        // 已被别的卡片手动选走的图标照样显示，只是高亮成「在用」；点它就从那张卡释放过来
        const usedByOthers = getManualIconUsageExcept(item.id);
        ICON_POOL.forEach(function(cls) {
            const owner = usedByOthers.get(cls);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'icon-picker-item';
            btn.dataset.iconClass = cls;
            const iconName = cls.replace(/^fas\s+fa-/, '').replace(/^fa-/, '').replace(/-/g, ' ');
            btn.title = owner ? t('iconPickInUseTip', { name: owner.name, icon: iconName }) : iconName;
            btn.setAttribute('aria-label', btn.title);
            if (cls === currentFa) btn.classList.add('active');
            if (owner) btn.classList.add('in-use');
            const i = document.createElement('i');
            i.className = cls;
            btn.appendChild(i);
            btn.addEventListener('click', function() {
                if (owner) {
                    // 该图标原来归哪张卡，就把那张卡放回自动，本卡接管这个图标
                    clearManualIcon(owner.id);
                    showMessage(t('msgIconTakeover', { name: owner.name }), false);
                }
                applyAndClose({ type: 'fa', value: cls }, owner ? '' : t('msgIconUpdated'));
            });
            grid.appendChild(btn);
        });

        content.querySelector('#iconPickSite').addEventListener('click', function() {
            applyAndClose({ type: 'favicon' }, t('msgIconUpdated'));
        });
        content.querySelector('#iconPickReset').addEventListener('click', function() {
            applyAndClose(null, t('msgIconReset'));
        });
        content.querySelector('#iconPickResetAll').addEventListener('click', function() {
            const total = Object.keys(manualIconMap).length;
            if (total === 0) { showMessage(t('msgIconResetNone'), false); close(); return; }
            clearAllManualIcons();
            refreshList();
            close();
            showMessage(t('msgIconResetAll', { count: total }), false);
        });
        content.querySelector('#iconPickClose').addEventListener('click', close);
        overlay.addEventListener('click', function(e) {
            if (isBackdropClick(e, overlay, backdropDownTarget)) close();
        });

        const firstBtn = grid.querySelector('.icon-picker-item');
        if (firstBtn) firstBtn.focus();
    }

    // ==================== 渲染主函数 ====================
    function refreshList(filterKeyword) {
        const grid = document.getElementById('urlList');
        if (!grid) return;
        // 不传关键词就沿用当前搜索态：否则任何一次重绘（改图标、删卡、拖拽）都会
        // 悄悄退出搜索结果，而输入框里还留着关键词
        const keyword = filterKeyword === undefined ? currentSearchKeyword : filterKeyword;
        const allItems = getList();
        // 当前目录被删除 / 被导入替换时，自动回到根目录
        if (currentFolderId !== null) {
            const cur = allItems.find(v => String(v.id) === String(currentFolderId));
            if (!cur || !isFolder(cur)) currentFolderId = null;
        }
        const items = getCurrentItems(allItems, keyword);
        syncIconMapWithItems(allItems);
        renderItems(items, allItems, keyword);
        updateFolderButtonText();
        updateEmptyState();
        updateStats();
    }

    // 一屏之外的卡片先不急着建 DOM：书签名多时首屏能省下大几百毫秒
    const RENDER_BATCH_SIZE = 120;
    const RENDER_BATCH_THRESHOLD = 300;
    const DEFER_FAVICON_THRESHOLD = 200;

    function appendCardsInBatches(grid, cards, done) {
        if (cards.length <= RENDER_BATCH_THRESHOLD) {
            const fragment = document.createDocumentFragment();
            cards.forEach(function(card) { fragment.appendChild(card); });
            grid.appendChild(fragment);
            done();
            return;
        }
        const schedule = typeof window !== 'undefined' && window.requestAnimationFrame
            ? window.requestAnimationFrame.bind(window)
            : function(cb) { return setTimeout(cb, 16); };
        let index = 0;
        const flush = function() {
            const fragment = document.createDocumentFragment();
            const end = Math.min(index + RENDER_BATCH_SIZE, cards.length);
            for (; index < end; index++) fragment.appendChild(cards[index]);
            grid.appendChild(fragment);
            if (index < cards.length) schedule(flush);
            else done();
        };
        flush();
    }

    function renderItems(items, allItems, filterKeyword) {
        const grid = document.getElementById('urlList');
        if (!grid) return;
        const iconMode = getSettings().iconMode || 'auto';
        const seenOrigins = new Set(); // 本轮渲染里已经用过站点图标的 origin
        // 卡多了才延迟取图标：800 张卡一次性请求 800 次 _favicon，而视口里只看得见几十张
        const deferFavicon = items.length > DEFER_FAVICON_THRESHOLD && typeof IntersectionObserver !== 'undefined';
        const byId = new Map(allItems.map(function(v) { return [String(v.id), v]; }));
        grid.innerHTML = '';

        if (items.length === 0) {
            const emptyMsg = document.createElement('div');
            emptyMsg.className = 'empty-msg';
            if (filterKeyword && filterKeyword.trim() !== '') {
                emptyMsg.innerHTML = t('searchNoResult', { keyword: escapeHtml(filterKeyword) }) || '未找到与“' + escapeHtml(filterKeyword) + '”相关的卡片';
            } else {
                emptyMsg.innerHTML = currentFolderId === null ? t('emptyRoot') : t('emptyFolder');
            }
            grid.appendChild(emptyMsg);
            return;
        }

        const cards = [];

        for (let item of items) {
            const isFolderItem = isFolder(item);
            const card = document.createElement('div');
            card.className = 'url-card' + (isFolderItem ? ' folder-card' : '');
            card.dataset.id = String(item.id);
            if (!isFolderItem) card.dataset.url = item.url;
            // 键盘可达：Tab 能走到卡片，Enter 打开，Shift+F10 / 菜单键出右键菜单
            card.tabIndex = 0;
            card.setAttribute('role', 'link');
            card.setAttribute('aria-label', item.name + (isFolderItem ? '' : ' ' + (item.domain || extractDomain(item.url))));

            const iconHtml = buildCardIconHtml(item, iconMode, seenOrigins, deferFavicon);

            let innerHtml = '<div class="url-card-content">' + iconHtml + '<span class="url-name">' + escapeHtml(item.name) + '</span>';
            if (isFolderItem) {
                innerHtml += '<span class="folder-toggle expanded"><i class="fas fa-chevron-right"></i></span>';
            }
            innerHtml += '</div>';

            if (isFolderItem) {
                const childCount = getChildCount(item.id, allItems);
                innerHtml += '<div class="folder-domain">' + t('folderCount', { count: childCount }) + '</div>';
            } else {
                innerHtml += '<div class="url-domain">' + escapeHtml(item.domain || extractDomain(item.url)) + '</div>';
            }

            card.innerHTML = innerHtml;

            card.addEventListener('keydown', function(e) {
                if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                    e.preventDefault();
                    card.click();
                } else if (e.key === 'F10' && e.shiftKey) {
                    e.preventDefault();
                    const found = byId.get(String(card.dataset.id));
                    if (!found || deleteMode || editMode) return;
                    const rect = card.getBoundingClientRect();
                    showContextMenu(getContextMenuItems(found, allItems), rect.left + 20, rect.top + 20);
                }
            });

            card.addEventListener('click', function(e) {
                e.stopPropagation();
                const id = card.dataset.id;

                if (editMode) {
                    openEditModalForItem(byId.get(String(id)));
                    return;
                }

                if (deleteMode) {
                    const strId = String(id);
                    if (selectedItems.has(strId)) {
                        selectedItems.delete(strId);
                        card.classList.remove('selected-for-delete');
                    } else {
                        selectedItems.add(strId);
                        card.classList.add('selected-for-delete');
                    }
                    updateDeleteCount();
                    return;
                }

                if (isFolderItem) {
                    navigateToFolder(item.id);
                } else if (item.url) {
                    openUrlFromEvent(item.url, e);
                }
            });

            // 中键：后台标签页打开（浏览器惯例）
            card.addEventListener('auxclick', function(e) {
                if (e.button !== 1 || isFolderItem || deleteMode || editMode) return;
                if (!item.url) return;
                e.preventDefault();
                openUrlIn(item.url, 'background');
            });

            card.addEventListener('contextmenu', function(e) {
                e.preventDefault();
                e.stopPropagation();
                if (deleteMode || editMode) return;
                const found = byId.get(String(card.dataset.id));
                if (!found) return;
                const menuItems = getContextMenuItems(found, allItems);
                showContextMenu(menuItems, e.clientX, e.clientY);
            });

            cards.push(card);
        }

        appendCardsInBatches(grid, cards, function() {
            setupFaviconLazyLoad(grid, deferFavicon);
            applyMaxColumnsSetting(getSettings().maxColumns);
            applyRowColors();
            updateBtnActiveState();
        });
    }

    // ==================== 文件夹导航 ====================
    function navigateToFolder(folderId) {
        if (String(folderId) === String(currentFolderId)) return;
        if (currentSearchKeyword) {
            clearLocalSearch();
        }
        const allItems = getList();
        const folder = allItems.find(v => String(v.id) === String(folderId));
        if (!folder || !isFolder(folder)) {
            showMessage(t('msgFolderNotExist'), true);
            return;
        }
        currentFolderId = folderId;
        refreshList();
    }

    function navigateToRoot() {
        if (currentSearchKeyword) {
            clearLocalSearch();
        }
        currentFolderId = null;
        refreshList();
    }

    function navigateUp() {
        if (currentFolderId === null) return;
        if (currentSearchKeyword) {
            clearLocalSearch();
            return;
        }
        const allItems = getList();
        const folder = allItems.find(v => String(v.id) === String(currentFolderId));
        if (folder && folder.parentId) currentFolderId = folder.parentId;
        else currentFolderId = null;
        refreshList();
    }

    // ==================== 添加/编辑操作 ====================
    // 统一设置弹窗形态：文件夹模式只有名称、不要网址
    // 文件夹只能从工具栏「目录」进入，添加卡片弹窗里不再提供模式切换
    function applyAddModalMode(isFolder) {
        const urlGroup = document.getElementById('addUrlGroup');
        const titleEl = document.querySelector('#addModal .modal-header h3');
        if (urlGroup) urlGroup.style.display = isFolder ? 'none' : 'block';
        if (titleEl) titleEl.textContent = isFolder ? t('createFolder') : t('addCard');
        const urlInput = document.getElementById('addUrl');
        const urlErr = document.getElementById('addUrlError');
        if (urlInput) clearFieldValidation(urlInput, urlErr);
    }

    function openAddModal() {
        exitAllModes();
        applyAddModalMode(false);
        const nameInput = document.getElementById('addName');
        if (nameInput) nameInput.value = '';
        const urlInput = document.getElementById('addUrl');
        if (urlInput) urlInput.value = '';
        openModalById('addModal');
        setTimeout(function() {
            const input = document.getElementById('addName');
            if (input) input.focus();
        }, 100);

        // startFormValidation 内部已经 stop 过一次，不必在这里再调
        const nameEl = document.getElementById('addName');
        const urlEl = document.getElementById('addUrl');
        const nameErr = document.getElementById('addNameError');
        const urlErr = document.getElementById('addUrlError');
        if (nameEl) clearFieldValidation(nameEl, nameErr);
        if (urlEl) clearFieldValidation(urlEl, urlErr);
        startFormValidation(setupAddFormValidation);
    }

    function submitAdd() {
        if (!validateAddForm()) return;

        const nameInput = document.getElementById('addName');
        const urlInput = document.getElementById('addUrl');
        const urlGroup = document.getElementById('addUrlGroup');
        if (!nameInput) return;
        let name = nameInput.value.trim();
        let url = urlInput ? urlInput.value.trim() : '';
        // 只有「目录 → 新建文件夹」这一条路径会把网址栏收起
        const isFolderItem = !!(urlGroup && urlGroup.style.display === 'none');

        if (!name) { showMessage(t('msgEnterName'), true); nameInput.focus(); return; }
        const newItem = { name: name, type: isFolderItem ? 'folder' : 'bookmark' };
        if (currentFolderId !== null) newItem.parentId = String(currentFolderId);

        if (!isFolderItem) {
            if (!url) { showMessage(t('msgEnterUrl'), true); if (urlInput) urlInput.focus(); return; }
            if (!/^https?:\/\//i.test(url)) { showMessage(t('msgInvalidUrl'), true); if (urlInput) { urlInput.focus(); urlInput.select(); } return; }
            newItem.url = url;
            newItem.domain = extractDomain(url);
        }

        if (!addItem(newItem)) {
            showMessage(t('msgSaveFailed'), true);
            return;
        }
        closeModalById('addModal');
        refreshList();
        if (nameInput) nameInput.value = '';
        if (urlInput) urlInput.value = '';
        exitAllModes();
        stopFormValidation();
    }

    function submitEdit() {
        if (!validateEditForm()) return;

        const nameInput = document.getElementById('editName');
        const urlInput = document.getElementById('editUrl');
        if (!nameInput) return;
        let newName = nameInput.value.trim();
        let newUrl = urlInput ? urlInput.value.trim() : '';
        if (!currentEditId) { showMessage(t('msgNoCardToEdit'), true); return; }
        if (!newName) { showMessage(t('msgEnterNewName'), true); nameInput.focus(); return; }

        const allItems = getList();
        const existing = allItems.find(v => String(v.id) === String(currentEditId));
        if (!existing) { showMessage(t('msgCardNotExist'), true); deactivateEditMode(); return; }

        const updateData = { name: newName };
        if (!isFolder(existing)) {
            if (!newUrl) { showMessage(t('msgEnterNewUrl'), true); if (urlInput) urlInput.focus(); return; }
            if (!/^https?:\/\//i.test(newUrl)) { showMessage(t('msgInvalidUrl'), true); if (urlInput) { urlInput.focus(); urlInput.select(); } return; }
            updateData.url = newUrl;
            updateData.domain = extractDomain(newUrl);
        }

        if (!editItem({ id: currentEditId, ...updateData })) {
            showMessage(t('msgSaveFailed'), true);
            return;
        }
        deactivateEditMode();
        refreshList();
        exitAllModes();
    }

    function showAddFolderModal() {
        exitAllModes();
        openAddModal();
        // 从「目录」进入：文件夹模式，不显示网址栏
        applyAddModalMode(true);
        stopFormValidation();
        startFormValidation(setupAddFormValidation);
    }

    // ==================== 表单验证函数 ====================
    function createErrorElement(input, id) {
        let error = document.getElementById(id);
        if (error) error.remove();
        error = document.createElement('div');
        error.id = id;
        error.className = 'input-error';
        input.parentNode.appendChild(error);
        return error;
    }

    function setFieldValid(input, errorEl) {
        input.style.borderColor = '#22c55e';
        input.style.boxShadow = '0 0 0 2px rgba(34, 197, 94, 0.15)';
        if (errorEl) {
            errorEl.style.display = 'none';
            errorEl.textContent = '';
        }
    }

    function setFieldError(input, errorEl, message) {
        input.style.borderColor = '#ef4444';
        input.style.boxShadow = '0 0 0 2px rgba(239, 68, 68, 0.15)';
        if (errorEl) {
            errorEl.textContent = message;
            errorEl.style.display = 'block';
        }
    }

    function clearFieldValidation(input, errorEl) {
        input.style.borderColor = '';
        input.style.boxShadow = '';
        if (errorEl) {
            errorEl.style.display = 'none';
            errorEl.textContent = '';
        }
    }

    // 校验器用模块内变量传递，不再挂 window 全局
    let addFormValidators = null;
    let editFormValidators = null;

    // 添加/编辑两个弹窗共用同一套校验逻辑（原来这里是近 90 行几乎逐字重复的两份实现）
    function bindFormValidation(opts) {
        const nameInput = document.getElementById(opts.nameId);
        const urlInput = document.getElementById(opts.urlId);
        if (!nameInput || !urlInput) return null;

        const nameError = createErrorElement(nameInput, opts.nameErrorId);
        const urlError = createErrorElement(urlInput, opts.urlErrorId);
        clearFieldValidation(nameInput, nameError);
        clearFieldValidation(urlInput, urlError);

        // 用户是否动过该字段：没动过的字段不因失焦弹红字（点弹窗空白处不该报错）
        let nameDirty = false;
        let urlDirty = false;
        const signal = opts.signal;
        const isFolderMode = opts.isFolderMode;

        function validateName(showEmptyError) {
            if (showEmptyError === undefined) showEmptyError = true;
            if (!nameInput.value.trim()) {
                if (showEmptyError) setFieldError(nameInput, nameError, t(opts.nameMsgKey));
                else clearFieldValidation(nameInput, nameError);
                return false;
            }
            setFieldValid(nameInput, nameError);
            return true;
        }

        function validateUrl(showEmptyError) {
            if (showEmptyError === undefined) showEmptyError = true;
            if (isFolderMode()) {
                clearFieldValidation(urlInput, urlError);
                return true;
            }
            let val = urlInput.value.trim();
            if (!val) {
                if (showEmptyError) setFieldError(urlInput, urlError, t(opts.urlMsgKey));
                else clearFieldValidation(urlInput, urlError);
                return false;
            }
            if (!/^https?:\/\//i.test(val)) {
                // 只输入了 baidu.com / 192.168.1.10:5000 这种裸地址时自动补 https://，
                // 免得用户为一个协议前缀返工；javascript: / data: 这类照样拒绝
                if (/^(localhost|[\w-]+(\.[\w-]+)+)(:\d+)?([/?#].*)?$/i.test(val)) {
                    val = 'https://' + val;
                    urlInput.value = val;
                } else {
                    setFieldError(urlInput, urlError, t('msgInvalidUrl'));
                    return false;
                }
            }
            if (!/^https?:\/\/[^\s]+$/i.test(val)) {
                setFieldError(urlInput, urlError, t('msgInvalidUrl'));
                return false;
            }
            setFieldValid(urlInput, urlError);
            return true;
        }

        function validateAll() {
            const nameOk = validateName(true);
            const urlOk = validateUrl(true);
            return nameOk && urlOk;
        }

        // 输入时实时反馈，但空值不报错；失焦时只有动过的字段才给结论
        nameInput.addEventListener('input', function() {
            nameDirty = true;
            validateName(false);
        }, { signal });
        nameInput.addEventListener('blur', function() {
            if (!nameDirty) return;
            // 合法则收起绿框，非法才留红字：失焦后界面回到干净状态
            if (validateName(false)) clearFieldValidation(nameInput, nameError);
        }, { signal });
        urlInput.addEventListener('input', function() {
            urlDirty = true;
            validateUrl(false);
        }, { signal });
        urlInput.addEventListener('blur', function() {
            if (!urlDirty || isFolderMode()) return;
            if (validateUrl(false)) clearFieldValidation(urlInput, urlError);
        }, { signal });

        [nameInput, urlInput].forEach(function(input) {
            input.addEventListener('keydown', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    if (validateAll()) opts.onSubmit();
                }
            }, { signal });
        });

        return {
            validateAll: validateAll,
            validateName: validateName,
            validateUrl: validateUrl,
            reset: function() {
                nameDirty = false;
                urlDirty = false;
                clearFieldValidation(nameInput, nameError);
                clearFieldValidation(urlInput, urlError);
            }
        };
    }

    function setupAddFormValidation(signal) {
        const urlGroup = document.getElementById('addUrlGroup');
        addFormValidators = bindFormValidation({
            nameId: 'addName',
            urlId: 'addUrl',
            nameErrorId: 'addNameError',
            urlErrorId: 'addUrlError',
            nameMsgKey: 'msgEnterName',
            urlMsgKey: 'msgEnterUrl',
            isFolderMode: function() { return !!(urlGroup && urlGroup.style.display === 'none'); },
            onSubmit: submitAdd,
            signal: signal
        });
    }

    function setupEditFormValidation(signal) {
        const urlGroup = document.getElementById('editUrlGroup');
        editFormValidators = bindFormValidation({
            nameId: 'editName',
            urlId: 'editUrl',
            nameErrorId: 'editNameError',
            urlErrorId: 'editUrlError',
            nameMsgKey: 'msgEnterNewName',
            urlMsgKey: 'msgEnterNewUrl',
            isFolderMode: function() { return !!(urlGroup && urlGroup.style.display === 'none'); },
            onSubmit: submitEdit,
            signal: signal
        });
    }

    function validateAddForm() {
        return addFormValidators ? addFormValidators.validateAll() : true;
    }

    function validateEditForm() {
        return editFormValidators ? editFormValidators.validateAll() : true;
    }

    // ==================== WebDAV 备份与恢复 ====================
    function getWebdavSettings() {
        // 不再内置任何默认凭据，用户名与应用密码只能由用户自己填写
        const defaultSettings = { username: '', password: '' };
        const saved = localStorage.getItem(WEBDAV_SETTINGS_KEY);
        if (saved) {
            try {
                return { ...defaultSettings, ...JSON.parse(saved) };
            } catch (e) {
                console.warn('读取WebDAV设置失败:', e);
                return defaultSettings;
            }
        }
        return defaultSettings;
    }

    function saveWebdavSettings(settings) {
        localStorage.setItem(WEBDAV_SETTINGS_KEY, JSON.stringify(settings));
    }

    function getWebdavConfig() {
        const usernameInput = document.getElementById('webdavUsername');
        const passwordInput = document.getElementById('webdavPassword');
        const settings = getWebdavSettings();
        return {
            server: APP_CONFIG.WEBDAV_SERVER,
            username: (usernameInput?.value.trim() || settings.username || ''),
            password: (passwordInput?.value.trim() || settings.password || '')
        };
    }

    // btoa 只吃 Latin-1：用户名/密码里有中文、emoji 会直接抛 InvalidCharacterError，
    // 表现是点「备份」毫无反应。这里先按 UTF-8 转字节再编码。
    function toBase64(str) {
        const bytes = new TextEncoder().encode(String(str));
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    }

    function getAuthHeader(username, password) {
        return 'Basic ' + toBase64(username + ':' + password);
    }

    function buildBackupPayload(list, extra) {
        return CscSanitize.buildBackupPayload(list, Object.assign({ version: APP_CONFIG.version }, extra || {}));
    }

    function extractBackupList(parsed) {
        return CscSanitize.extractBackupList(parsed);
    }

    function migrateBackupList(extracted) {
        return CscSanitize.migrateBackupList(extracted);
    }

    // 所有 WebDAV 请求都带超时，避免坚果云无响应时 UI 永远卡在「⏳ 正在上传」
    const WEBDAV_TIMEOUT = 20000;
    // 书签上千条时备份包会到 1MB 以上，慢网下 20 秒不够，按体积放宽
    const WEBDAV_TIMEOUT_LARGE = 60000;
    const WEBDAV_LARGE_BYTES = 1024 * 1024;

    function fetchWithTimeout(url, options, timeoutMs) {
        const controller = new AbortController();
        const timer = setTimeout(function() { controller.abort(); }, timeoutMs || WEBDAV_TIMEOUT);
        return fetch(url, Object.assign({}, options, { signal: controller.signal }))
            .finally(function() { clearTimeout(timer); });
    }

    async function ensureDirectory(username, password, dirPath) {
        const auth = getAuthHeader(username, password);
        const dirUrl = APP_CONFIG.WEBDAV_SERVER + (dirPath || APP_CONFIG.BACKUP_DIR);
        try {
            const response = await fetchWithTimeout(dirUrl, {
                method: 'MKCOL',
                headers: { 'Authorization': auth }
            });
            if (response.status === 201 || response.status === 405 || response.status === 409) {
                // 目录已就绪
                return true;
            }
            if (response.status === 404) {
                const rootResponse = await fetchWithTimeout(APP_CONFIG.WEBDAV_SERVER, {
                    method: 'PROPFIND',
                    headers: { 'Authorization': auth, 'Depth': '0' }
                });
                return rootResponse.ok;
            }
            return response.ok;
        } catch (e) {
            console.warn('创建目录出错:', e.message);
            return false;
        }
    }

    function ensureBackupDirectory(username, password) {
        return ensureDirectory(username, password, APP_CONFIG.BACKUP_DIR);
    }

    // 历史版本子目录：Lingdong/versions/
    function ensureVersionsDirectory(username, password) {
        return ensureDirectory(username, password, APP_CONFIG.BACKUP_VERSIONS_DIR);
    }

    async function uploadToNutstore(username, password, data, filename, dirPath) {
        const auth = getAuthHeader(username, password);
        const targetDir = dirPath || APP_CONFIG.BACKUP_DIR;
        const fileUrl = APP_CONFIG.WEBDAV_SERVER + targetDir + filename;
        // 坚果云对「首次创建 + 写入」有时要求分两步，404 时先建空文件再写
        const putTimeout = data.length > WEBDAV_LARGE_BYTES ? WEBDAV_TIMEOUT_LARGE : WEBDAV_TIMEOUT;
        const put = (contentType, body) => fetchWithTimeout(fileUrl, {
            method: 'PUT',
            headers: Object.assign({ 'Authorization': auth }, contentType ? { 'Content-Type': contentType } : {}),
            body: body
        }, putTimeout);
        try {
            await ensureDirectory(username, password, targetDir);
            const response = await put('application/json', data);
            if (response.ok) return { success: true };
            if (response.status === 404) {
                const createResponse = await put('application/octet-stream', '');
                if (createResponse.ok) {
                    const writeResponse = await put('application/json', data);
                    if (writeResponse.ok) return { success: true };
                }
            }
            return { success: false, status: response.status };
        } catch (e) {
            return { success: false, error: e.message };
        }
    }

    function downloadFromNutstore(username, password, filename) {
        return downloadFromPath(username, password, APP_CONFIG.BACKUP_DIR, filename);
    }

    // ==================== 历史版本（按时间归档，保留最近 N 份） ====================
    function pad2(n) { return n < 10 ? '0' + n : String(n); }

    // 本地时间戳做文件名，肉眼就能认出版本对应的日期时刻
    function formatVersionStamp(date) {
        const d = date || new Date();
        return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) +
            '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
    }

    function parseVersionStamp(filename) {
        const m = /(\d{8})-(\d{6})/.exec(String(filename || ''));
        if (!m) return null;
        const y = m[1].slice(0, 4), mo = m[1].slice(4, 6), da = m[1].slice(6, 8);
        const h = m[2].slice(0, 2), mi = m[2].slice(2, 4), se = m[2].slice(4, 6);
        const date = new Date(Number(y), Number(mo) - 1, Number(da), Number(h), Number(mi), Number(se));
        return isNaN(date.getTime()) ? null : date;
    }

    // 解析 PROPFIND 的 XML：只看 localName，避免前缀不是 d: 时解析失败
    function parsePropfindEntries(xmlText) {
        const entries = [];
        if (!xmlText) return entries;
        let doc;
        try {
            doc = new DOMParser().parseFromString(xmlText, 'application/xml');
        } catch (e) {
            return entries;
        }
        const all = doc.getElementsByTagName('*');
        const nodes = [];
        for (let i = 0; i < all.length; i++) {
            if (all[i].localName === 'response') nodes.push(all[i]);
        }
        nodes.forEach(function(node) {
            const children = node.getElementsByTagName('*');
            let href = '';
            let lastModified = '';
            let size = 0;
            let isCollection = false;
            for (let i = 0; i < children.length; i++) {
                const el = children[i];
                const name = el.localName;
                if (name === 'href') href = (el.textContent || '').trim();
                else if (name === 'getlastmodified') lastModified = (el.textContent || '').trim();
                else if (name === 'getcontentlength') size = parseInt(el.textContent, 10) || 0;
                else if (name === 'collection') isCollection = true;
            }
            if (!href) return;
            const rawName = href.split('?')[0].replace(/\/+$/, '');
            const parts = rawName.split('/');
            let filename = parts[parts.length - 1] || '';
            try { filename = decodeURIComponent(filename); } catch (e) { /* 保持原样 */ }
            entries.push({ href: href, filename: filename, lastModified: lastModified, size: size, isCollection: isCollection });
        });
        return entries;
    }

    async function listRemoteEntries(username, password, dirPath) {
        const auth = getAuthHeader(username, password);
        const dirUrl = APP_CONFIG.WEBDAV_SERVER + dirPath;
        try {
            const response = await fetchWithTimeout(dirUrl, {
                method: 'PROPFIND',
                headers: { 'Authorization': auth, 'Depth': '1' }
            });
            if (!response.ok && response.status !== 207) {
                return { success: false, status: response.status };
            }
            const text = await response.text();
            return { success: true, entries: parsePropfindEntries(text) };
        } catch (e) {
            return { success: false, error: e.message };
        }
    }

    // 列出历史版本（新→旧），只认 lingdong_nav_*.json
    async function listBackupVersions(username, password) {
        const result = await listRemoteEntries(username, password, APP_CONFIG.BACKUP_VERSIONS_DIR);
        if (!result.success) return result;
        const versions = result.entries
            .filter(function(e) { return !e.isCollection && CscSanitize.isSafeRemoteFilename(e.filename); })
            .map(function(e) {
                const date = parseVersionStamp(e.filename);
                return {
                    filename: e.filename,
                    size: e.size,
                    date: date,
                    time: date ? date.getTime() : (Date.parse(e.lastModified) || 0)
                };
            })
            .sort(function(a, b) { return b.time - a.time; });
        return { success: true, versions: versions };
    }

    async function deleteRemoteFile(username, password, dirPath, filename) {
        if (!CscSanitize.isSafeRemoteFilename(filename)) {
            return { success: false, error: 'unsafe-filename' };
        }
        const auth = getAuthHeader(username, password);
        const fileUrl = APP_CONFIG.WEBDAV_SERVER + dirPath + filename;
        try {
            const response = await fetchWithTimeout(fileUrl, {
                method: 'DELETE',
                headers: { 'Authorization': auth }
            });
            return { success: response.ok || response.status === 204, status: response.status };
        } catch (e) {
            return { success: false, error: e.message };
        }
    }

    // 归档一份带时间戳的版本，并按保留份数清掉最旧的
    async function archiveBackupVersion(username, password, dataStr) {
        const dirReady = await ensureVersionsDirectory(username, password);
        if (!dirReady) return { success: false, error: 'versions-dir-failed' };
        const filename = 'lingdong_nav_' + formatVersionStamp(new Date()) + '.json';
        const upload = await uploadToNutstore(username, password, dataStr, filename, APP_CONFIG.BACKUP_VERSIONS_DIR);
        if (!upload.success) return upload;
        const pruned = await pruneOldVersions(username, password);
        return { success: true, filename: filename, pruned: pruned };
    }

    async function pruneOldVersions(username, password) {
        const keep = Math.max(1, APP_CONFIG.VERSION_KEEP || 5);
        const listed = await listBackupVersions(username, password);
        if (!listed.success || !listed.versions || listed.versions.length <= keep) return 0;
        const extra = listed.versions.slice(keep);
        let removed = 0;
        for (let i = 0; i < extra.length; i++) {
            const res = await deleteRemoteFile(username, password, APP_CONFIG.BACKUP_VERSIONS_DIR, extra[i].filename);
            if (res.success) removed++;
        }
        return removed;
    }

    // WebDAV 操作统一入口：缺账号或独立密码时弹一句提示并返回 null，调用方直接收手
    function requireWebdavConfig() {
        const config = getWebdavConfig();
        if (!config.username || !config.password) {
            showMessage(t('webdavMsgMissingConfig'), true);
            return null;
        }
        return config;
    }

    async function testWebdavConnection() {
        const config = requireWebdavConfig();
        if (!config) return false;
        const { username, password } = config;
        try {
            const auth = getAuthHeader(username, password);
            const response = await fetchWithTimeout(APP_CONFIG.WEBDAV_SERVER, {
                method: 'PROPFIND',
                headers: { 'Authorization': auth, 'Depth': '0' }
            });
            if (response.ok) {
                const dirTest = await ensureBackupDirectory(username, password);
                saveWebdavSettings({ username, password });
                const uInput = document.getElementById('webdavUsername');
                const pInput = document.getElementById('webdavPassword');
                if (uInput) uInput.value = username;
                if (pInput) pInput.value = password;
                if (dirTest) {
                    showMessage(t('webdavMsgTestSuccess') + ' ' + t('webdavMsgDirReady'), false);
                } else {
                    showMessage(t('webdavMsgTestSuccess') + ' ' + t('webdavMsgDirWarning'), false);
                }
                return true;
            } else {
                showMessage(t('webdavMsgTestFailed') + ' (HTTP ' + response.status + ')', true);
                return false;
            }
        } catch (e) {
            console.error('测试错误:', e);
            showMessage(t('webdavMsgTestError') + ': ' + e.message, true);
            return false;
        }
    }

    async function webdavBackup() {
        const config = requireWebdavConfig();
        if (!config) return;
        const { username, password } = config;
        const list = getList();
        if (list.length === 0) {
            showMessage(t('webdavMsgNoData'), true);
            return;
        }
        const dataStr = JSON.stringify(buildBackupPayload(list), null, 2);
        showMessage(t('webdavMsgUploading'), false);
        const result = await uploadToNutstore(username, password, dataStr, APP_CONFIG.BACKUP_FILE_NAME);
        if (result.success) {
            showMessage(t('webdavMsgBackupSuccess', { count: list.length }), false);
            // 顺手归档一份历史版本；失败不影响本次备份成功，只记日志
            archiveBackupVersion(username, password, dataStr).then(function(archive) {
                if (!archive.success) console.warn('历史版本归档失败:', archive);
            });
        } else {
            let errorMsg = t('webdavMsgBackupFailed');
            if (result.status === 404) errorMsg += '\n' + t('webdavMsgErrorNoWritePermission');
            else if (result.status === 401) errorMsg += '\n' + t('webdavMsgErrorWrongPassword');
            else if (result.status === 409) errorMsg += '\n' + t('webdavMsgErrorConflict');
            else if (result.error) errorMsg += '\n' + result.error;
            showMessage(errorMsg, true);
            console.error('备份失败:', result);
        }
    }

    // 把一份备份数据（手动备份 / 每日自动备份 / 历史版本都走这里）解析并恢复
    function applyRestorePayload(backupData) {
        const extracted = extractBackupList(backupData);
        if (!extracted) {
            showMessage(t('webdavMsgInvalidData'), true);
            return false;
        }
        const data = migrateBackupList(extracted);
        let backupInfo = '';
        if (!Array.isArray(backupData)) {
            if (backupData.timestamp) {
                backupInfo += '<br>📅 ' + escapeHtml(t('webdavBackupTime')) + ': ' + escapeHtml(new Date(backupData.timestamp).toLocaleString());
            }
            if (backupData.version) {
                backupInfo += '<br>📦 ' + escapeHtml(t('webdavVersion')) + ': ' + escapeHtml(String(backupData.version));
            }
        }

        if (data.length === 0) {
            showMessage(t('webdavMsgNoValidData'), true);
            return false;
        }

        const validData = sanitizeItems(data);
        if (validData.length === 0) {
            showMessage(t('webdavMsgNoValidData'), true);
            return false;
        }

        const confirmMsg = t('webdavMsgRestoreConfirm', { count: validData.length }) + backupInfo;
        showConfirm(
            t('confirm') || '确认',
            confirmMsg,
            function() {
                if (!replaceList(validData)) {
                    showMessage(t('msgSaveFailed'), true);
                    return;
                }
                showMessage(t('webdavMsgRestoreSuccess', { count: validData.length }) + describeSanitizeReport(), false);
            }
        );
        return true;
    }

    async function webdavRestore() {
        const config = requireWebdavConfig();
        if (!config) return;
        const { username, password } = config;
        showMessage(t('webdavMsgDownloading'), false);
        // 先读手动备份，读不到再回退到每日自动备份
        let result = await downloadFromNutstore(username, password, APP_CONFIG.BACKUP_FILE_NAME);
        if (!result.success) {
            result = await downloadFromNutstore(username, password, APP_CONFIG.AUTO_BACKUP_FILE_NAME);
        }
        if (!result.success) {
            let errorMsg = t('webdavMsgNoBackup');
            if (result.status === 404) errorMsg += '\n' + t('webdavMsgNoBackupHint');
            else if (result.error) errorMsg += '\n' + result.error;
            showMessage(errorMsg, true);
            return;
        }
        applyRestorePayload(result.data);
    }

    // 历史版本：列出远端 versions 目录，让用户挑一份指定日期的快照恢复
    async function webdavRestoreVersion() {
        const config = requireWebdavConfig();
        if (!config) return;
        const { username, password } = config;
        showMessage(t('webdavMsgLoadingVersions'), false);
        const listed = await listBackupVersions(username, password);
        if (!listed.success) {
            let errorMsg = t('webdavMsgVersionsFailed');
            if (listed.status === 401) errorMsg += '\n' + t('webdavMsgErrorWrongPassword');
            else if (listed.error) errorMsg += '\n' + listed.error;
            showMessage(errorMsg, true);
            return;
        }
        const versions = listed.versions || [];
        if (versions.length === 0) {
            showMessage(t('webdavMsgNoVersions'), true);
            return;
        }
        showVersionPicker(username, password, versions);
    }

    function formatBytes(bytes) {
        if (!bytes) return '-';
        if (bytes < 1024) return bytes + ' B';
        return (bytes / 1024).toFixed(1) + ' KB';
    }

    function showVersionPicker(username, password, versions) {
        const overlay = document.createElement('div');
        overlay.className = 'modal version-picker-modal';
        overlay.style.display = 'flex';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', t('webdavVersionsTitle'));

        const content = document.createElement('div');
        content.className = 'modal-content version-picker-content';
        content.innerHTML =
            '<div class="modal-header"><h3>' + escapeHtml(t('webdavVersionsTitle')) + '</h3></div>' +
            '<div class="modal-body">' +
                '<div class="version-picker-hint">' + escapeHtml(t('webdavVersionsHint', { count: APP_CONFIG.VERSION_KEEP })) + '</div>' +
                '<div class="version-list" role="list"></div>' +
            '</div>' +
            '<div class="modal-buttons">' +
                '<button type="button" class="modal-btn cancel-btn" id="versionPickClose">' + escapeHtml(t('cancel')) + '</button>' +
            '</div>';
        overlay.appendChild(content);
        document.body.appendChild(overlay);

        let modalEntry = null;
        const close = function() {
            overlay.remove();
            unregisterDynamicModal(modalEntry);
        };
        modalEntry = registerDynamicModal(overlay, close);
        content.querySelector('#versionPickClose').addEventListener('click', close);

        const listEl = content.querySelector('.version-list');
        versions.forEach(function(v, index) {
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'version-item';
            row.setAttribute('role', 'listitem');
            const label = v.date ? v.date.toLocaleString() : v.filename;
            row.innerHTML =
                '<span class="version-date">' + escapeHtml(label) + (index === 0 ? ' <span class="version-latest">' + escapeHtml(t('webdavVersionLatest')) + '</span>' : '') + '</span>' +
                '<span class="version-size">' + escapeHtml(formatBytes(v.size)) + '</span>';
            row.addEventListener('click', async function() {
                row.classList.add('loading');
                showMessage(t('webdavMsgDownloading'), false);
                const result = await downloadFromPath(username, password, APP_CONFIG.BACKUP_VERSIONS_DIR, v.filename);
                row.classList.remove('loading');
                if (!result.success) {
                    let errorMsg = t('webdavMsgVersionDownloadFailed');
                    if (result.status === 404) errorMsg += '\n' + t('webdavMsgNoBackupHint');
                    else if (result.error) errorMsg += '\n' + result.error;
                    showMessage(errorMsg, true);
                    return;
                }
                close();
                applyRestorePayload(result.data);
            });
            listEl.appendChild(row);
        });
    }

    // downloadFromNutstore 目前把目录写死成备份目录，这里补一个可指定子目录的版本
    async function downloadFromPath(username, password, dirPath, filename) {
        // 文件名来自远端列表，拼 URL 前必须过白名单，防止 ../ 之类穿越目录
        if (!CscSanitize.isSafeRemoteFilename(filename)) {
            return { success: false, error: 'unsafe-filename' };
        }
        const auth = getAuthHeader(username, password);
        const fileUrl = APP_CONFIG.WEBDAV_SERVER + dirPath + filename;
        try {
            const response = await fetchWithTimeout(fileUrl, {
                method: 'GET',
                headers: { 'Authorization': auth }
            });
            if (response.ok) {
                const data = await response.json();
                return { success: true, data: data };
            }
            return { success: false, status: response.status };
        } catch (e) {
            return { success: false, error: e.message };
        }
    }

    function bindWebdavEvents() {
        const backupBtn = document.getElementById('webdavBackupBtn');
        const restoreBtn = document.getElementById('webdavRestoreBtn');
        const testBtn = document.getElementById('webdavTestBtn');
        const versionsBtn = document.getElementById('webdavVersionsBtn');
        const usernameInput = document.getElementById('webdavUsername');
        const passwordInput = document.getElementById('webdavPassword');
        if (!backupBtn || !restoreBtn || !testBtn || !usernameInput || !passwordInput) return;

        const settings = getWebdavSettings();
        usernameInput.value = settings.username || '';
        passwordInput.value = settings.password || '';

        let saveTimer = null;
        function autoSaveWebdavSettings() {
            if (saveTimer) clearTimeout(saveTimer);
            saveTimer = setTimeout(() => {
                const s = {
                    username: usernameInput?.value.trim() || '',
                    password: passwordInput?.value.trim() || ''
                };
                if (s.username && s.password) saveWebdavSettings(s);
                saveTimer = null;
            }, 800);
        }
        usernameInput.addEventListener('input', autoSaveWebdavSettings);
        passwordInput.addEventListener('input', autoSaveWebdavSettings);

        backupBtn.addEventListener('click', webdavBackup);
        restoreBtn.addEventListener('click', webdavRestore);
        testBtn.addEventListener('click', testWebdavConnection);
        if (versionsBtn) versionsBtn.addEventListener('click', webdavRestoreVersion);
    }

    // ==================== 设置事件绑定 ====================
    function bindSettingsEvents() {
        const settingsBtn = document.getElementById('settingsBtn');
        const closeBtn = document.getElementById('closeSettingsBtn');
        const exportBtn = document.getElementById('settingsExportBtn');
        const importBtn = document.getElementById('settingsImportBtn');
        const undoImportBtn = document.getElementById('settingsUndoImportBtn');
        const maxColSlider = document.getElementById('maxColumnsSlider');
        const maxColValue = document.getElementById('maxColumnsValue');
        const oddPicker = document.getElementById('oddColorPicker');
        const evenPicker = document.getElementById('evenColorPicker');
        const resetOdd = document.getElementById('resetOddColor');
        const resetEven = document.getElementById('resetEvenColor');
        const opacitySlider = document.getElementById('opacitySlider');
        const opacityValue = document.getElementById('opacityValue');
        const rowGapSlider = document.getElementById('rowGapSlider');
        const rowGapValue = document.getElementById('rowGapValue');
        const colGapSlider = document.getElementById('colGapSlider');
        const colGapValue = document.getElementById('colGapValue');
        const fontSizeSlider = document.getElementById('fontSizeSlider');
        const fontSizeValue = document.getElementById('fontSizeValue');
        const langZhBtn = document.getElementById('langZhBtn');
        const langEnBtn = document.getElementById('langEnBtn');
        const resetBgBtn = document.getElementById('resetBgBtn');
        const applyBgBtn = document.getElementById('applyBgBtn');
        const bgImageUpload = document.getElementById('bgImageUpload');
        const uploadFileBtn = document.getElementById('uploadFileBtn');
        const selectedFileName = document.getElementById('selectedFileName');

        if (uploadFileBtn && bgImageUpload) {
            uploadFileBtn.addEventListener('click', function() { bgImageUpload.click(); });
        }
        if (bgImageUpload && selectedFileName) {
            bgImageUpload.addEventListener('change', function(e) {
                const file = e.target.files[0];
                if (file) { selectedFileName.value = file.name; }
                else { selectedFileName.value = ''; }
            });
        }

        function openModal() {
            const settings = getSettings();
            if (maxColSlider) maxColSlider.value = settings.maxColumns;
            if (maxColValue) maxColValue.innerText = settings.maxColumns;
            if (opacitySlider) opacitySlider.value = settings.opacity;
            if (opacityValue) opacityValue.innerText = settings.opacity + '%';
            // 色板跟随当前主题：深色编辑 oddColor/evenColor，亮色编辑 lightOddColor/lightEvenColor
            if (oddPicker) oddPicker.value = getActiveColor('odd');
            if (evenPicker) evenPicker.value = getActiveColor('even');
            updateThemeButtons();
            if (rowGapSlider) rowGapSlider.value = settings.rowGap || DEFAULT_ROW_GAP;
            if (rowGapValue) rowGapValue.innerText = (settings.rowGap || DEFAULT_ROW_GAP).toFixed(1) + 'px';
            if (colGapSlider) colGapSlider.value = settings.colGap || DEFAULT_COL_GAP;
            if (colGapValue) colGapValue.innerText = (settings.colGap || DEFAULT_COL_GAP).toFixed(1) + 'px';
            if (fontSizeSlider) fontSizeSlider.value = settings.fontSize || DEFAULT_FONT_SIZE;
            if (fontSizeValue) fontSizeValue.innerText = (settings.fontSize || DEFAULT_FONT_SIZE).toFixed(1) + 'rem';
            updateLangButtons();
            openModalById('settingsModal');
        }

        if (settingsBtn) settingsBtn.addEventListener('click', function() { exitAllModes(); openModal(); });
        if (closeBtn) closeBtn.addEventListener('click', function() {
            closeModalById('settingsModal');
        });

        window.addEventListener('click', function(e) {
            const settingsModal = document.getElementById('settingsModal');
            const aboutModal = document.getElementById('aboutModal');
            const addModal = document.getElementById('addModal');
            const editModal = document.getElementById('editModal');
            const batchDeleteModal = document.getElementById('batchDeleteModal');
            const confirmModal = document.getElementById('confirmModal');
            const suggestions = document.getElementById('searchSuggestions');
            // 按下点必须在遮罩本身，否则在弹窗里拖选文字/拖滑块滑出到遮罩上松手会误关
            const down = backdropDownTarget;
            backdropDownTarget = null;
            if (isBackdropClick(e, settingsModal, down)) settingsModal.style.display = 'none';
            if (isBackdropClick(e, aboutModal, down)) aboutModal.style.display = 'none';
            if (isBackdropClick(e, addModal, down)) closeModalById('addModal');
            if (isBackdropClick(e, editModal, down)) deactivateEditMode();
            if (isBackdropClick(e, batchDeleteModal, down)) batchDeleteModal.style.display = 'none';
            if (isBackdropClick(e, confirmModal, down)) hideConfirm();
            if (suggestions && !suggestions.contains(e.target) && !e.target.closest('.search-wrapper')) {
                closeSuggestions();
            }
        });

        if (exportBtn) {
            exportBtn.addEventListener('click', function() {
                const list = getList();
                if (list.length === 0) { showMessage(t('msgNoDataToExport'), true); return; }
                exportData();
                closeModalById('settingsModal');
            });
        }
        if (importBtn) {
            importBtn.addEventListener('click', function() {
                importData();
                closeModalById('settingsModal');
            });
        }
        if (undoImportBtn) {
            undoImportBtn.addEventListener('click', function() {
                undoImport();
            });
        }
        bindRangeSetting(maxColSlider, maxColValue, 'maxColumns', function(v) { return String(v); }, true);
        bindRangeSetting(opacitySlider, opacityValue, 'opacity', function(v) { return v + '%'; }, true);
        bindRangeSetting(fontSizeSlider, fontSizeValue, 'fontSize', function(v) { return v.toFixed(1) + 'rem'; });
        bindRangeSetting(rowGapSlider, rowGapValue, 'rowGap', function(v) { return v.toFixed(1) + 'px'; });
        bindRangeSetting(colGapSlider, colGapValue, 'colGap', function(v) { return v.toFixed(1) + 'px'; });
        if (oddPicker) {
            oddPicker.addEventListener('input', function(e) { setRowColor('odd', e.target.value); });
        }
        if (evenPicker) {
            evenPicker.addEventListener('input', function(e) { setRowColor('even', e.target.value); });
        }
        if (resetOdd) {
            resetOdd.addEventListener('click', function() {
                const value = isLightTheme() ? DEFAULT_LIGHT_ODD_COLOR : DEFAULT_ODD_COLOR;
                if (oddPicker) oddPicker.value = value;
                setRowColor('odd', value);
            });
        }
        if (resetEven) {
            resetEven.addEventListener('click', function() {
                const value = isLightTheme() ? DEFAULT_LIGHT_EVEN_COLOR : DEFAULT_EVEN_COLOR;
                if (evenPicker) evenPicker.value = value;
                setRowColor('even', value);
            });
        }
        const iconModeGroup = document.getElementById('iconModeGroup');
        if (iconModeGroup) {
            iconModeGroup.querySelectorAll('button[data-icon-mode]').forEach(function(btn) {
                btn.addEventListener('click', function() {
                    const settings = getSettings();
                    if (settings.iconMode === btn.dataset.iconMode) return;
                    settings.iconMode = btn.dataset.iconMode;
                    saveSettings(settings);
                    updateIconModeButtons();
                    refreshList();
                });
            });
        }
        const themeGroup = document.getElementById('themeGroup');
        if (themeGroup) {
            themeGroup.querySelectorAll('button[data-theme-mode]').forEach(function(btn) {
                btn.addEventListener('click', function() {
                    const settings = getSettings();
                    if (getThemeMode() === btn.dataset.themeMode) return;
                    settings.theme = btn.dataset.themeMode;
                    saveSettings(settings);
                    applyTheme();
                    updateThemeButtons();
                    applyRowColors();
                    // 亮色 / 深色切换后色板代表的是另一套颜色，刷新一下输入框的值
                    if (oddPicker) oddPicker.value = getActiveColor('odd');
                    if (evenPicker) evenPicker.value = getActiveColor('even');
                });
            });
        }
        if (langZhBtn) langZhBtn.addEventListener('click', function() { setLang('zh'); });
        if (langEnBtn) langEnBtn.addEventListener('click', function() { setLang('en'); });
        if (resetBgBtn) {
            resetBgBtn.addEventListener('click', function() {
                saveBgSettings({ bgImage: '' });
                const upload = document.getElementById('bgImageUpload');
                if (upload) upload.value = '';
                const fileName = document.getElementById('selectedFileName');
                if (fileName) { fileName.value = ''; }
                applyBackground();
            });
        }
        if (applyBgBtn && bgImageUpload) {
            applyBgBtn.addEventListener('click', function() {
                const file = bgImageUpload.files[0];
                if (!file) { showMessage(t('msgSelectImage'), true); return; }
                uploadBackgroundImage(file);
            });
        }
    }

    // ==================== 数据导入导出 ====================
    function exportData() {
        const list = getList();
        const dataStr = JSON.stringify(buildBackupPayload(list), null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const now = new Date();
        const dateStr = now.getFullYear() +
            (now.getMonth() + 1).toString().padStart(2, '0') +
            now.getDate().toString().padStart(2, '0');
        const prefix = currentLang === 'zh' ? '灵动导航' : 'LingDong_Navigation';
        a.download = prefix + dateStr + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showMessage(t('msgExportSuccess', { count: list.length }), false);
    }

    // 导入上限 5MB：正常导航备份只有几百 KB，超过这个量级基本是选错了文件
    const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
    // 导入前把现有数据存一份快照，可以一键撤回
    const PREIMPORT_SNAPSHOT_KEY = 'bookList_preimport';

    function savePreImportSnapshot() {
        try {
            localStorage.setItem(PREIMPORT_SNAPSHOT_KEY, JSON.stringify(getList()));
            return true;
        } catch (e) {
            console.warn('保存导入前快照失败:', e);
            return false;
        }
    }

    function undoImport() {
        const raw = localStorage.getItem(PREIMPORT_SNAPSHOT_KEY);
        if (!raw) {
            showMessage(t('msgUndoImportEmpty'), false);
            return;
        }
        let data;
        try {
            data = JSON.parse(raw);
        } catch (e) {
            showMessage(t('msgUndoImportEmpty'), true);
            return;
        }
        if (!Array.isArray(data)) {
            showMessage(t('msgUndoImportEmpty'), true);
            return;
        }
        const restored = sanitizeItems(data);
        showConfirm(t('undoImportConfirmTitle'), t('undoImportConfirmText', { count: restored.length }), function() {
            if (!replaceList(restored)) {
                showMessage(t('msgSaveFailed'), true);
                return;
            }
            showMessage(t('msgUndoImportDone', { count: restored.length }) + describeSanitizeReport(), false);
        });
    }

    function importData() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (!file) return;
            if (file.size > MAX_IMPORT_BYTES) {
                showMessage(t('msgImportTooLarge', { size: (file.size / 1048576).toFixed(1) }), true);
                return;
            }
            const reader = new FileReader();
            reader.addEventListener('load', function(evt) {
                let data;
                try {
                    data = JSON.parse(evt.target.result);
                } catch (err) {
                    showMessage(t('msgImportJsonError'), true);
                    return;
                }
                const extracted = extractBackupList(data);
                if (!extracted) {
                    showMessage(t('msgImportInvalidFormat'), true);
                    return;
                }
                const validData = sanitizeItems(migrateBackupList(extracted));
                if (validData.length === 0) {
                    showMessage(t('msgImportNoValidData'), true);
                    return;
                }
                // 覆盖式导入必须先确认，避免误覆盖既有数据
                showConfirm(t('importConfirmTitle'), t('importConfirmText', { count: validData.length }), function() {
                    savePreImportSnapshot();
                    if (!replaceList(validData)) {
                        showMessage(t('msgSaveFailed'), true);
                        return;
                    }
                    showMessage(t('msgImportSuccess', { count: validData.length }) + ' ' + t('msgImportSnapshotKept') + describeSanitizeReport(), false);
                });
            });
            reader.readAsText(file);
        });
        input.click();
    }

    // 数据清洗与备份迁移都在 js/sanitize.js（纯函数，可脱离浏览器单测），这里只做一层薄封装
    let navSanitizer = null;
    function getSanitizer() {
        if (!navSanitizer) {
            const lib = (typeof CscSanitize !== 'undefined') ? CscSanitize : null;
            if (!lib) throw new Error('js/sanitize.js 未加载');
            navSanitizer = lib.createSanitizer({ generateId: generateId, extractDomain: extractDomain });
        }
        return navSanitizer;
    }

    function sanitizeItems(data) {
        return getSanitizer().sanitizeItems(data).items;
    }

    // 清洗后的补水提示：只在真剔除了内容时才追加，正常导入不多说一句
    function describeSanitizeReport() {
        const r = getSanitizer().getReport();
        const bits = [];
        if (!r) return '';
        if (r.invalidUrl) bits.push(t('sanitizeInvalidUrl', { count: r.invalidUrl }));
        if (r.name) bits.push(t('sanitizeNoName', { count: r.name }));
        if (r.duplicate) bits.push(t('sanitizeDuplicate', { count: r.duplicate }));
        if (r.cycle) bits.push(t('sanitizeCycle', { count: r.cycle }));
        if (r.badParent) bits.push(t('sanitizeBadParent', { count: r.badParent }));
        return bits.length ? ' ' + t('sanitizeSummary', { detail: bits.join('，') }) : '';
    }

    function uploadBackgroundImage(file) {
        const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/gif', 'image/webp'];
        if (!validTypes.includes(file.type)) {
            showMessage(t('msgInvalidImageType', { type: file.type }), true);
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            showMessage(t('msgImageTooLarge', { size: (file.size / 1024 / 1024).toFixed(2) }), true);
            return;
        }
        const reader = new FileReader();
        reader.addEventListener('load', function(e) {
            if (saveBgSettings({ bgImage: e.target.result })) {
                applyBackground();
                showMessage(t('msgBgApplySuccess'), false);
            } else {
                showMessage(t('msgBgStoreFailed'), true);
            }
        });
        reader.addEventListener('error', function() {
            showMessage(t('msgImageReadError'), true);
        });
        reader.readAsDataURL(file);
    }

    // ==================== 搜索功能（增强） ====================
    function initSearchEngine() {
        const searchInput = document.getElementById('searchInput');
        const searchBtn = document.getElementById('searchBtn');
        const searchClearBtn = document.getElementById('searchClearBtn');
        const engineBtns = document.querySelectorAll('.engine-btn');
        const suggestionsContainer = document.getElementById('searchSuggestions');
        let currentEngine = null;

        loadSearchHistory();

        function updateLocalSearchMode() {
            localSearchMode = (currentEngine === null);
            updateSearchPlaceholder();
            if (!localSearchMode) {
                if (currentSearchKeyword) {
                    clearLocalSearch();
                }
                closeSuggestions();
            } else {
                const val = searchInput?.value.trim();
                if (val) {
                    performLocalSearch(val);
                }
            }
        }

        function switchEngine(engineId) {
            if (currentEngine === engineId) {
                currentEngine = null;
                engineBtns.forEach(btn => btn.classList.remove('active'));
                updateLocalSearchMode();
                return;
            }
            currentEngine = engineId;
            engineBtns.forEach(btn => {
                btn.classList.toggle('active', btn.dataset.engine === engineId);
            });
            updateLocalSearchMode();
        }

        function doSearch() {
            const keyword = searchInput.value.trim();
            if (!keyword) {
                showMessage(t('msgEnterKeyword'), true);
                searchInput.focus();
                return;
            }
            if (localSearchMode) {
                performLocalSearch(keyword);
            } else {
                const engineToUse = currentEngine || 'baidu';
                window.open(APP_CONFIG.SEARCH_ENGINES[engineToUse].url + encodeURIComponent(keyword), '_blank');
            }
        }

        function handleInput() {
            const keyword = searchInput.value;
            const wrapper = searchInput.closest('.search-wrapper');
            if (wrapper) wrapper.classList.toggle('has-text', keyword.length > 0);

            if (searchDebounceTimer) {
                clearTimeout(searchDebounceTimer);
                searchDebounceTimer = null;
            }

            if (!localSearchMode) {
                closeSuggestions();
                return;
            }

            suggestionActiveIndex = -1;
            searchDebounceTimer = setTimeout(() => {
                searchDebounceTimer = null;
                const kw = keyword.trim();
                if (kw === '') {
                    currentSearchKeyword = '';
                    clearLocalSearch();
                    closeSuggestions();
                    return;
                }
                // 边打字边搜也要记住搜索态：统计、ESC、后续重绘都靠它判断
                currentSearchKeyword = kw;
                refreshList(kw);
                const allItems = getList();
                const suggestions = getSuggestions(kw, allItems);
                showSuggestions(suggestions);
            }, 200);
        }

        if (searchBtn) {
            searchBtn.addEventListener('click', function(e) {
                e.preventDefault();
                doSearch();
            });
        }

        if (searchInput) {
            searchInput.addEventListener('input', handleInput);
            searchInput.addEventListener('keydown', function(e) {
                const els = getSuggestionEls();
                const panelOpen = !!(suggestionsContainer && suggestionsContainer.classList.contains('show'));
                if (e.key === 'ArrowDown' && localSearchMode && panelOpen && els.length) {
                    // 下拉开着时方向键在建议项之间移动，不改变输入框内容
                    e.preventDefault();
                    setActiveSuggestion(suggestionActiveIndex + 1);
                    return;
                }
                if (e.key === 'ArrowUp' && localSearchMode && panelOpen && els.length) {
                    e.preventDefault();
                    setActiveSuggestion(suggestionActiveIndex - 1);
                    return;
                }
                if (e.key === 'Enter') {
                    e.preventDefault();
                    // 有键盘高亮项就执行那一项，否则按当前输入框内容搜索
                    if (localSearchMode && panelOpen && suggestionActiveIndex >= 0 && activateSuggestion(suggestionActiveIndex)) {
                        closeSuggestions();
                        return;
                    }
                    doSearch();
                    closeSuggestions();
                }
                if (e.key === 'Escape') {
                    closeSuggestions();
                    if (currentSearchKeyword) {
                        clearLocalSearch();
                    }
                }
            });
            searchInput.addEventListener('focus', function() {
                if (localSearchMode && searchInput.value.trim()) {
                    const allItems = getList();
                    const suggestions = getSuggestions(searchInput.value, allItems);
                    showSuggestions(suggestions);
                } else if (localSearchMode && !searchInput.value) {
                    const suggestions = getSuggestions('', getList());
                    showSuggestions(suggestions);
                }
            });
            searchInput.addEventListener('blur', function() {
                setTimeout(closeSuggestions, 200);
            });
        }

        if (searchClearBtn) {
            searchClearBtn.addEventListener('click', function(e) {
                e.preventDefault();
                clearLocalSearch();
                if (searchInput) searchInput.focus();
            });
        }

        engineBtns.forEach(btn => {
            btn.addEventListener('click', function() {
                const engine = btn.dataset.engine;
                if (engine && APP_CONFIG.SEARCH_ENGINES[engine]) {
                    switchEngine(engine);
                }
            });
        });

        currentEngine = null;
        engineBtns.forEach(btn => btn.classList.remove('active'));
        localSearchMode = true;
        updateSearchPlaceholder();
        if (searchInput && searchInput.value.trim()) {
            refreshList(searchInput.value.trim());
        }

        document.addEventListener('click', function(e) {
            if (suggestionsContainer && !suggestionsContainer.contains(e.target) && !e.target.closest('.search-wrapper')) {
                closeSuggestions();
            }
        });
    }

    // ==================== 关于事件 ====================
    function bindAboutEvents() {
        const aboutBtn = document.getElementById('aboutBtn');
        const closeAboutBtn = document.getElementById('closeAboutBtn');
        if (aboutBtn) {
            aboutBtn.addEventListener('click', function() {
                exitAllModes();
                openModalById('aboutModal');
            });
        }
        if (closeAboutBtn) {
            closeAboutBtn.addEventListener('click', function() {
                closeModalById('aboutModal');
            });
        }
    }

    // ==================== 核心事件绑定 ====================
    function bindCoreEvents() {
        const addBtn = document.getElementById('ctrlAddBtn');
        if (addBtn) addBtn.addEventListener('click', function() { openAddModal(); });

        const confirmAdd = document.getElementById('confirmAddBtn');
        if (confirmAdd) confirmAdd.addEventListener('click', submitAdd);

        const cancelAdd = document.getElementById('cancelAddBtn');
        if (cancelAdd) {
            cancelAdd.addEventListener('click', function() {
                closeModalById('addModal');
                stopFormValidation();
            });
        }

        const confirmEdit = document.getElementById('confirmEditBtn');
        if (confirmEdit) confirmEdit.addEventListener('click', submitEdit);

        const cancelEdit = document.getElementById('cancelEditBtn');
        if (cancelEdit) cancelEdit.addEventListener('click', function() { deactivateEditMode(); });

        const editBtn = document.getElementById('ctrlEditBtn');
        if (editBtn) {
            editBtn.addEventListener('click', function() {
                if (editMode) deactivateEditMode();
                else { exitAllModes(); activateEditMode(); }
            });
        }

        const delBtn = document.getElementById('ctrlDeleteBtn');
        if (delBtn) {
            delBtn.addEventListener('click', function() {
                if (deleteMode) executeDelete();
                else { exitAllModes(); activateDeleteMode(); }
            });
        }

        const cancelBatch = document.getElementById('cancelBatchDeleteBtn');
        if (cancelBatch) {
            cancelBatch.addEventListener('click', function() {
                closeModalById('batchDeleteModal');
            });
        }

        const confirmBatch = document.getElementById('confirmBatchDeleteBtn');
        if (confirmBatch) confirmBatch.addEventListener('click', confirmBatchDelete);

        const confirmOk = document.getElementById('confirmModalOkBtn');
        if (confirmOk) {
            confirmOk.addEventListener('click', function() {
                if (confirmCallback) confirmCallback();
                hideConfirm();
            });
        }

        const confirmCancel = document.getElementById('confirmModalCancelBtn');
        if (confirmCancel) {
            confirmCancel.addEventListener('click', function() {
                if (confirmCancelCallback) confirmCancelCallback();
                hideConfirm();
            });
        }

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                const addModal = document.getElementById('addModal');
                const editModal = document.getElementById('editModal');
                const batchDeleteModal = document.getElementById('batchDeleteModal');
                const confirmModal = document.getElementById('confirmModal');
                const aboutModal = document.getElementById('aboutModal');
                const settingsModal = document.getElementById('settingsModal');
                const suggestions = document.getElementById('searchSuggestions');
                if (suggestions && suggestions.classList.contains('show')) {
                    closeSuggestions();
                    return;
                }
                if (closeTopDynamicModal()) return;
                if (addModal && addModal.style.display === 'flex') closeModalById('addModal');
                else if (editModal && editModal.style.display === 'flex') deactivateEditMode();
                else if (batchDeleteModal && batchDeleteModal.style.display === 'flex') batchDeleteModal.style.display = 'none';
                else if (confirmModal && confirmModal.style.display === 'flex') hideConfirm();
                else if (deleteMode) deactivateDeleteMode();
                else if (editMode) deactivateEditMode();
                else if (aboutModal && aboutModal.style.display === 'flex') aboutModal.style.display = 'none';
                else if (settingsModal && settingsModal.style.display === 'flex') settingsModal.style.display = 'none';
                else if (currentSearchKeyword) clearLocalSearch();
            }
            if (e.key === 'Backspace' && !e.target.closest('input') && !e.target.closest('textarea')) {
                if (currentFolderId !== null) {
                    e.preventDefault();
                    navigateUp();
                }
            }
        });

        document.addEventListener('contextmenu', function(e) {
            if (e.target.closest('.url-card')) return;
            // 输入框 / 可编辑区域 / 已选中文本保留浏览器原生菜单（复制、粘贴）
            if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
            const selection = window.getSelection ? String(window.getSelection()).trim() : '';
            if (selection) return;
            e.preventDefault();
            if (deleteMode || editMode) return;
            // 空白处右键给一条常用操作入口；根目录把「打开全部」放在最上面，
            // 文件夹视图里则是「添加 / 目录 / 打开全部 / 主页」的老顺序
            const menuItems = [];
            if (currentFolderId === null) {
                menuItems.push({ label: t('openFolderAll'), action: function() { openAllInFolder(null, 'background'); } });
            }
            menuItems.push({ label: t('add'), action: function() { openAddModal(); } });
            menuItems.push({ label: t('folder'), action: function() { showAddFolderModal(); } });
            if (currentFolderId !== null) {
                menuItems.push({ label: t('openFolderAll'), action: function() { openAllInFolder(currentFolderId, 'background'); } });
                menuItems.push({ label: t('home'), action: function() { navigateToRoot(); } });
            }
            showContextMenu(menuItems, e.clientX, e.clientY);
        });
    }

    // ==================== 初始化数据 ====================
    function initData() {
        const existing = getList();
        // 数据损坏时 getList 会兜底返回空数组，此时绝不能灌种子数据——
        // 那等于拿 7 条示例把用户原有书签彻底覆盖掉（原文已备份在 bookList_corrupt_* 里）
        if (corruptedBackupKey) return;
        if (existing.length === 0) {
            var folder1 = generateId();
            var folder2 = generateId();
            saveList([
                { id: folder1, name: '常用工具', type: 'folder' },
                { id: generateId(), name: '百度搜索', url: 'https://www.baidu.com', domain: 'baidu.com', type: 'bookmark' },
                { id: generateId(), name: '谷歌搜索', url: 'https://www.google.com', domain: 'google.com', type: 'bookmark' },
                { id: generateId(), name: '今日头条', url: 'https://www.toutiao.com/', domain: 'toutiao.com', type: 'bookmark' },
                { id: folder2, name: '开发资源', type: 'folder' },
                { id: generateId(), name: 'GitHub', url: 'https://github.com', domain: 'github.com', type: 'bookmark', parentId: String(folder2) },
                { id: generateId(), name: 'Stack Overflow', url: 'https://stackoverflow.com', domain: 'stackoverflow.com', type: 'bookmark', parentId: String(folder2) }
            ]);
        }
    }

// ==================== 启动 ====================
function init() {
    getLang();
    applyLanguage();

    // localStorage 被清空时先从 chrome.storage.local 镜像恢复，再启动
    restoreFromMirror(startApp);
}

function startApp() {
    // 【关键】先初始化图标系统（从 localStorage 恢复映射）
    initIconSystem();

    applyTheme();

    bindCoreEvents();
    bindSettingsEvents();
    bindAboutEvents();
    bindWebdavEvents();
    initSearchEngine();
    initData();
    applyAllSettings();
    applyBackground();
    refreshList();
    initSortable();

    // 浏览器级快捷键（commands）转进来的命令
    bindNavCommands();

    // 多标签页同时打开时，别各自为政地互相覆盖
    bindModalFocusTrap();
    bindModalFocusReturn();

    watchMirrorChanges(function() {
        refreshList();
    }, function() {
        applyAllSettings();
        applyBackground();
    });

    // getList() 刚才若是从损坏数据里兜底返回空，这里明确告警一次，避免用户以为数据自己没了
    if (corruptedBackupKey) {
        showMessage(t('msgDataCorruptBackup', { key: corruptedBackupKey }), true);
    }

    let resizeTimer = null;
    window.addEventListener('resize', function() {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function() {
            applyMaxColumnsSetting(getSettings().maxColumns);
            applyRowColors();
        }, 120);
    });

    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        setTimeout(function() { searchInput.focus(); }, 60);
    }

    checkAndPerformAutoBackup();
    initStatsControl();
    openSettingsFromHash();
}

// ==================== 扩展存储镜像（chrome.storage.local） ====================
// 同键镜像写入合并：拖动滑块一秒能触发几十次 chrome.storage.local.set，
// 合到 250ms 一次即可；离开页面前再补一次，别把最后一次改动留在缓冲里。
const pendingMirrorWrites = new Map();
let mirrorFlushTimer = null;

function flushMirrorWrites() {
    if (mirrorFlushTimer) { clearTimeout(mirrorFlushTimer); mirrorFlushTimer = null; }
    if (pendingMirrorWrites.size === 0) return;
    const writes = Array.from(pendingMirrorWrites.entries());
    pendingMirrorWrites.clear();
    writes.forEach(function(pair) {
        const payload = {};
        payload[pair[0]] = pair[1];
        try {
            chrome.storage.local.set(payload);
        } catch (e) {
            console.warn('写入扩展存储失败:', e);
        }
    });
}

function mirrorSet(key, value, immediate) {
    try {
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
    } catch (e) {
        return;
    }
    pendingMirrorWrites.set(key, value);
    if (immediate) { flushMirrorWrites(); return; }
    if (mirrorFlushTimer) return;
    mirrorFlushTimer = setTimeout(flushMirrorWrites, 250);
}

// 另一个新标签页改了数据时，把变更同步过来，避免「后保存的静默覆盖先保存的」
let applyingRemoteChange = false;

function watchMirrorChanges(onListChanged, onSettingsChanged) {
    try {
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.onChanged) return;
        chrome.storage.onChanged.addListener(function(changes, area) {
            if (area !== 'local' || applyingRemoteChange) return;
            if (changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
                const incoming = JSON.stringify(changes[STORAGE_KEY].newValue);
                if (incoming !== localStorage.getItem(STORAGE_KEY)) {
                    applyingRemoteChange = true;
                    try {
                        localStorage.setItem(STORAGE_KEY, incoming);
                        onListChanged && onListChanged();
                    } catch (e) {
                        console.warn('同步其它标签页的书签失败:', e);
                    } finally {
                        applyingRemoteChange = false;
                    }
                }
            }
            if (changes[SETTINGS_KEY] && changes[SETTINGS_KEY].newValue) {
                const incoming = JSON.stringify(changes[SETTINGS_KEY].newValue);
                if (incoming !== localStorage.getItem(SETTINGS_KEY)) {
                    try {
                        localStorage.setItem(SETTINGS_KEY, incoming);
                        onSettingsChanged && onSettingsChanged();
                    } catch (e) {
                        console.warn('同步其它标签页的设置失败:', e);
                    }
                }
            }
        });
    } catch (e) {
        console.warn('监听扩展存储变更失败:', e);
    }
}

function mirrorGetAll(callback) {
    try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get(null, function(data) {
                callback(data || {});
            });
            return;
        }
    } catch (e) {
        console.warn('读取扩展存储失败:', e);
    }
    callback({});
}

function restoreFromMirror(callback) {
    // 逐键判断：以前只要 bookList 还在就整体跳过，导致「书签还在、设置和图标映射被清空」回填不了
    mirrorGetAll(function(data) {
        try {
            [STORAGE_KEY, SETTINGS_KEY, BG_SETTINGS_KEY, ICON_MAP_KEY, MANUAL_ICON_KEY].forEach(function(key) {
                if (data[key] === undefined || data[key] === null) return;
                if (localStorage.getItem(key)) return;
                // chrome.storage 里存的是对象；早期版本可能存过序列化好的字符串，别再包一层引号
                localStorage.setItem(key, typeof data[key] === 'string' ? data[key] : JSON.stringify(data[key]));
            });
            if (data[STORAGE_KEY]) console.info('♻️ 已从扩展存储恢复书签数据');
        } catch (e) {
            console.warn('从扩展存储恢复失败:', e);
        }
        callback();
    });
}

// popup 里的「打开设置」通过 #settings 直达
function openSettingsFromHash() {
    if (location.hash !== '#settings') return;
    const btn = document.getElementById('settingsBtn');
    if (btn) btn.click();
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
}

// ==================== 每日自动备份 ====================
function getTodayDateStr() {
    const now = new Date();
    return now.getFullYear() + '-' +
           String(now.getMonth() + 1).padStart(2, '0') + '-' +
           String(now.getDate()).padStart(2, '0');
}

// 自动备份失败后别每次开新标签页都重试刷日志：冷却 6 小时，连续失败后转静默
const AUTO_BACKUP_FAIL_KEY = 'auto_backup_fail_state';
const AUTO_BACKUP_RETRY_GAP = 6 * 60 * 60 * 1000;
const AUTO_BACKUP_QUIET_AFTER = 3;

function getAutoBackupFailState() {
    try {
        const raw = localStorage.getItem(AUTO_BACKUP_FAIL_KEY);
        const state = raw ? JSON.parse(raw) : null;
        return state && typeof state.ts === 'number' ? state : { ts: 0, count: 0 };
    } catch (e) {
        return { ts: 0, count: 0 };
    }
}

function recordAutoBackupFailure() {
    const prev = getAutoBackupFailState();
    const count = (prev.count || 0) + 1;
    try {
        localStorage.setItem(AUTO_BACKUP_FAIL_KEY, JSON.stringify({ ts: Date.now(), count: count }));
    } catch (e) {}
    return count;
}

function clearAutoBackupFailure() {
    try {
        localStorage.removeItem(AUTO_BACKUP_FAIL_KEY);
    } catch (e) {}
}

function getLastAutoBackupDate() {
    try {
        return localStorage.getItem(AUTO_BACKUP_KEY) || '';
    } catch (e) {
        return '';
    }
}

function recordAutoBackupToday() {
    try {
        localStorage.setItem(AUTO_BACKUP_KEY, getTodayDateStr());
    } catch (e) {
        console.warn('记录自动备份日期失败:', e);
    }
}

async function checkAndPerformAutoBackup() {
    const today = getTodayDateStr();
    const lastBackup = getLastAutoBackupDate();

    if (lastBackup === today) {
        console.info('📅 今天已自动备份，跳过');
        return;
    }

    const failState = getAutoBackupFailState();
    if (failState.ts && Date.now() - failState.ts < AUTO_BACKUP_RETRY_GAP) {
        const waitMin = Math.ceil((AUTO_BACKUP_RETRY_GAP - (Date.now() - failState.ts)) / 60000);
        console.debug('⏳ 上次自动备份失败，' + waitMin + ' 分钟后再试');
        return;
    }

    const config = getWebdavConfig();
    const { username, password } = config;
    if (!username || !password) {
        console.info('⚠️ WebDAV 未配置，跳过自动备份');
        return;
    }

    const list = getList();
    if (list.length === 0) {
        console.info('⚠️ 无数据可备份，跳过自动备份');
        return;
    }

    console.info('☁️ 开始每日自动备份到坚果云...');

    try {
        const result = await performAutoBackup(username, password, list);
        if (result.success) {
            recordAutoBackupToday();
            clearAutoBackupFailure();
            console.info('✅ 每日自动备份成功！已备份 ' + list.length + ' 个项目');
        } else {
            const fails = recordAutoBackupFailure();
            // 连续失败多次多半是配置或服务端问题，再刷 warn 只是噪音
            const log = fails > AUTO_BACKUP_QUIET_AFTER ? console.debug : console.warn;
            log('⚠️ 每日自动备份失败（连续第 ' + fails + ' 次）:', result.message);
        }
    } catch (e) {
        recordAutoBackupFailure();
        console.error('❌ 每日自动备份异常:', e);
    }
}

async function performAutoBackup(username, password, list) {
    const dataStr = JSON.stringify(buildBackupPayload(list, { autoBackup: true }), null, 2);

    // 自动备份写独立文件，避免覆盖用户手动备份的版本
    const result = await uploadToNutstore(username, password, dataStr, APP_CONFIG.AUTO_BACKUP_FILE_NAME);

    if (result.success) {
        return { success: true };
    } else {
        let message = '备份失败';
        if (result.status === 404) message = '无写入权限';
        else if (result.status === 401) message = '应用密码错误';
        else if (result.error) message = result.error;
        return { success: false, message: message };
    }
}


// ==================== 启动入口 ====================
// 放在文件最末尾：所有函数声明都已求值，不再依赖函数提升「碰巧」能跑
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
})();
