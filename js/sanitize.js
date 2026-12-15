// 备份 / 导入数据的清洗与迁移（纯函数，不碰 DOM、不碰存储）
// 从 main.js 里抽出来的第一个模块：数据安不安全这里说了算，也能脱离浏览器单测。
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.CscSanitize = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    // 只有 http/https 能进列表：javascript:、data:、file: 一律挡掉
    const SAFE_URL_RE = /^https?:\/\/[^\s]+$/i;

    // 远端文件名白名单：拼 URL 前先过这一关，挡住 ../、斜杠、编码绕过
    const REMOTE_VERSION_FILE_RE = /^lingdong_nav_\d{8}-\d{6}\.json$/;
    const REMOTE_NAMED_FILES = new Set(['lingdong_nav_backup.json', 'lingdong_nav_auto_backup.json']);

    function isSafeRemoteFilename(name) {
        if (typeof name !== 'string' || !name) return false;
        if (name.indexOf('/') >= 0 || name.indexOf('\\') >= 0 || name.indexOf('..') >= 0) return false;
        return REMOTE_NAMED_FILES.has(name) || REMOTE_VERSION_FILE_RE.test(name);
    }

    // 载荷结构版本：改字段就在这里加一条迁移，老备份照旧能读
    const BACKUP_SCHEMA_VERSION = 2;

    function emptyReport() {
        return { total: 0, name: 0, duplicate: 0, invalidUrl: 0, badParent: 0, cycle: 0 };
    }

    // 统一清洗导入 / 云端恢复的数据：补 id、去重、校验 URL、纠正无效 parentId、切断父链环
    // deps: { generateId(), extractDomain(url) }
    function createSanitizer(deps) {
        const generateId = deps.generateId;
        const extractDomain = deps.extractDomain;
        let lastReport = emptyReport();

        function sanitizeItems(data) {
            const list = Array.isArray(data) ? data : [];
            const report = emptyReport();
            const seen = new Set();
            const cleaned = [];

            list.forEach(function (item) {
                report.total++;
                if (!item || typeof item !== 'object' || Array.isArray(item)) { report.name++; return; }
                const name = typeof item.name === 'string' ? item.name.trim() : '';
                if (!name) { report.name++; return; }
                const type = item.type === 'folder' ? 'folder' : 'bookmark';
                const id = (item.id === undefined || item.id === null || item.id === '')
                    ? String(generateId())
                    : String(item.id);
                if (seen.has(id)) { report.duplicate++; return; }
                seen.add(id);

                const out = { id: id, name: name, type: type };
                if (type === 'bookmark') {
                    const url = typeof item.url === 'string' ? item.url.trim() : '';
                    if (!SAFE_URL_RE.test(url)) { report.invalidUrl++; return; }
                    out.url = url;
                    out.domain = item.domain ? String(item.domain) : extractDomain(url);
                }
                if (item.parentId !== undefined && item.parentId !== null && String(item.parentId) !== '') {
                    out.parentId = String(item.parentId);
                }
                cleaned.push(out);
            });

            // 1) parentId 必须指向真实存在的文件夹，且不能指向自己
            const folderIds = new Set(cleaned
                .filter(function (v) { return v.type === 'folder'; })
                .map(function (v) { return v.id; }));
            cleaned.forEach(function (item) {
                if (item.parentId && (!folderIds.has(item.parentId) || item.parentId === item.id)) {
                    delete item.parentId;
                    report.badParent++;
                }
            });

            // 2) 父链不许成环（A→B、B→A 这类互指）：走到重复节点就把当前项丢回根目录
            const byId = new Map(cleaned.map(function (v) { return [v.id, v]; }));
            cleaned.forEach(function (item) {
                if (!item.parentId) return;
                const chain = new Set([item.id]);
                let cur = item;
                while (cur && cur.parentId) {
                    const parent = byId.get(cur.parentId);
                    if (!parent) break;
                    if (chain.has(parent.id)) {
                        delete item.parentId;
                        report.cycle++;
                        break;
                    }
                    chain.add(parent.id);
                    cur = parent;
                }
            });

            lastReport = report;
            return { items: cleaned, report: report };
        }

        function getReport() {
            return lastReport;
        }

        return { sanitizeItems: sanitizeItems, getReport: getReport };
    }

    // 把任意历史形态的备份/导出取成「书签数组 + schemaVersion」：
    // v2 载荷 {schemaVersion,data} / v1 载荷 {version,timestamp,data} / 裸数组（原版导出）
    function extractBackupList(parsed) {
        if (Array.isArray(parsed)) return { list: parsed, schemaVersion: 0 };
        if (parsed && Array.isArray(parsed.data)) {
            const v = Number(parsed.schemaVersion);
            return { list: parsed.data, schemaVersion: Number.isFinite(v) ? v : 1 };
        }
        return null;
    }

    // 0/1/2 三代字段结构兼容，这里只兜「缺字段」；将来真改结构，按 schemaVersion 在这里加分支
    function migrateBackupList(extracted) {
        const list = (extracted && Array.isArray(extracted.list)) ? extracted.list : [];
        if (extracted.schemaVersion >= BACKUP_SCHEMA_VERSION) return list;
        return list.map(function (item) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
            return item;
        });
    }

    // 手动备份 / 每日自动备份 / 本地导出共用同一份载荷结构
    function buildBackupPayload(list, options) {
        options = options || {};
        const payload = {
            schemaVersion: BACKUP_SCHEMA_VERSION,
            version: options.version || '',
            timestamp: options.timestamp || new Date().toISOString(),
            totalItems: list.length,
            data: list
        };
        if (options.autoBackup) payload.autoBackup = true;
        return payload;
    }

    return {
        SAFE_URL_RE: SAFE_URL_RE,
        REMOTE_VERSION_FILE_RE: REMOTE_VERSION_FILE_RE,
        isSafeRemoteFilename: isSafeRemoteFilename,
        BACKUP_SCHEMA_VERSION: BACKUP_SCHEMA_VERSION,
        createSanitizer: createSanitizer,
        extractBackupList: extractBackupList,
        migrateBackupList: migrateBackupList,
        buildBackupPayload: buildBackupPayload
    };
});
