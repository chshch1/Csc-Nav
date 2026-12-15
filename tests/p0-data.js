// P0 数据可靠性回归：导入/恢复的 URL 白名单、文件夹父子防环、备份 schemaVersion 迁移
const { createSuite } = require('./harness');
const suite = createSuite('p0-data');
const check = suite.check;

const lib = require('../js/sanitize.js');

// 用固定的 id 生成器，断言才好写
let seq = 0;
function makeSanitizer() {
    seq = 0;
    return lib.createSanitizer({
        generateId: function() { return 'gen-' + (++seq); },
        extractDomain: function(url) {
            try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
        }
    });
}

suite.run(async function() {
    // ---------- 1. URL 白名单 ----------
    {
        const s = makeSanitizer();
        const items = [
            { id: 'a', name: '正常', type: 'bookmark', url: 'https://www.baidu.com/s?wd=x' },
            { id: 'b', name: '脚本注入', type: 'bookmark', url: 'javascript:alert(1)' },
            { id: 'c', name: '内联数据', type: 'bookmark', url: 'data:text/html,<script>alert(1)</script>' },
            { id: 'd', name: '空网址', type: 'bookmark', url: '' },
            { id: 'e', name: '没有 url 字段', type: 'bookmark' },
            { id: 'f', name: '本地文件', type: 'bookmark', url: 'file:///etc/passwd' },
            { id: 'g', name: 'http 允许', type: 'bookmark', url: 'http://intranet.local/x' },
            { id: 'h', name: '文件夹不受 url 约束', type: 'folder' }
        ];
        const out = s.sanitizeItems(items);
        const ids = out.items.map(function(v) { return v.id; }).sort().join(',');
        check('javascript: 被剔除', !out.items.some(function(v) { return v.id === 'b'; }));
        check('data: 被剔除', !out.items.some(function(v) { return v.id === 'c'; }));
        check('file: 被剔除', !out.items.some(function(v) { return v.id === 'f'; }));
        check('空网址与缺 url 的书签被剔除', !out.items.some(function(v) { return v.id === 'd' || v.id === 'e'; }));
        check('http/https 与文件夹正常保留', ids === 'a,g,h', ids);
        check('剔除数量被统计', out.report.invalidUrl === 5, JSON.stringify(out.report));
        check('domain 由 url 推导', out.items.find(function(v) { return v.id === 'a'; }).domain === 'baidu.com');
    }

    // ---------- 2. 文件夹父子关系防环 ----------
    {
        const s = makeSanitizer();
        const out = s.sanitizeItems([
            { id: 'A', name: 'A', type: 'folder', parentId: 'B' },
            { id: 'B', name: 'B', type: 'folder', parentId: 'A' },
            { id: 'C', name: 'C', type: 'folder', parentId: 'A' },
            { id: 'D', name: 'D', type: 'folder', parentId: 'D' },
            { id: 'E', name: 'E', type: 'bookmark', url: 'https://e.com', parentId: 'missing' },
            { id: 'F', name: 'F', type: 'folder', parentId: 'F0' },
            { id: 'F0', name: 'F0', type: 'folder' }
        ]);
        const byId = {};
        out.items.forEach(function(v) { byId[v.id] = v; });
        check('A↔B 互指不会再形成环', !(byId.A.parentId === 'B' && byId.B.parentId === 'A'),
            'A.parent=' + byId.A.parentId + ' B.parent=' + byId.B.parentId);
        check('成环的入口项回到根目录', byId.A.parentId === undefined, String(byId.A.parentId));
        check('环外的子项不受牵连', byId.C.parentId === 'A', String(byId.C.parentId));
        check('自己指向自己会被清掉', byId.D.parentId === undefined, String(byId.D.parentId));
        check('不存在的 parentId 会被清掉', byId.E.parentId === undefined, String(byId.E.parentId));
        check('正常父子链保留', byId.F.parentId === 'F0', String(byId.F.parentId));
        check('环与坏父级数量被统计', out.report.cycle >= 1 && out.report.badParent >= 2, JSON.stringify(out.report));

        // 三级长链也要能走通（A→B→C 不是环）
        const s2 = makeSanitizer();
        const chain = s2.sanitizeItems([
            { id: 'x1', name: '一级', type: 'folder' },
            { id: 'x2', name: '二级', type: 'folder', parentId: 'x1' },
            { id: 'x3', name: '三级', type: 'folder', parentId: 'x2' }
        ]);
        check('三级正常父子链不被误判成环', chain.report.cycle === 0, JSON.stringify(chain.report));
    }

    // ---------- 3. 重名/重复 id ----------
    {
        const s = makeSanitizer();
        const out = s.sanitizeItems([
            { id: 'dup', name: '第一次', type: 'bookmark', url: 'https://a.com' },
            { id: 'dup', name: '第二次', type: 'bookmark', url: 'https://b.com' },
            { name: '   ', type: 'bookmark', url: 'https://c.com' },
            null,
            'not-an-object'
        ]);
        check('重复 id 只留第一条', out.items.length === 1 && out.items[0].name === '第一次');
        check('无名称与非法条目被统计', out.report.name === 3 && out.report.duplicate === 1, JSON.stringify(out.report));
        check('缺 id 的条目会补一个', makeSanitizer().sanitizeItems([{ name: 'x', type: 'bookmark', url: 'https://x.com' }]).items[0].id === 'gen-1');
    }

    // ---------- 4. 备份载荷与迁移 ----------
    {
        const payload = lib.buildBackupPayload([{ id: 'a', name: 'a', type: 'bookmark', url: 'https://a.com' }], {
            version: '0.5.0',
            timestamp: '2026-12-15T00:00:00.000Z'
        });
        check('载荷带 schemaVersion', payload.schemaVersion === lib.BACKUP_SCHEMA_VERSION, String(payload.schemaVersion));
        check('载荷保留 version/timestamp/totalItems/data',
            payload.version === '0.5.0' && payload.totalItems === 1 && Array.isArray(payload.data),
            JSON.stringify(Object.keys(payload)));
        check('自动备份载荷带 autoBackup 标记',
            lib.buildBackupPayload([], { autoBackup: true }).autoBackup === true);

        const fromArray = lib.extractBackupList([{ id: 'a' }]);
        check('裸数组按 schemaVersion 0 处理', fromArray && fromArray.schemaVersion === 0, JSON.stringify(fromArray));
        const fromV1 = lib.extractBackupList({ version: '0.3.0', timestamp: 'x', data: [{ id: 'a' }] });
        check('无 schemaVersion 的老载荷按 v1 处理', fromV1 && fromV1.schemaVersion === 1, JSON.stringify(fromV1));
        const fromV2 = lib.extractBackupList(payload);
        check('新载荷读到 schemaVersion 2', fromV2 && fromV2.schemaVersion === 2, JSON.stringify(fromV2));
        check('不是备份的 JSON 返回 null', lib.extractBackupList({ foo: 1 }) === null && lib.extractBackupList('x') === null);
        check('迁移对三代结构都返回数组',
            Array.isArray(lib.migrateBackupList(fromArray)) &&
            Array.isArray(lib.migrateBackupList(fromV1)) &&
            Array.isArray(lib.migrateBackupList(fromV2)));
    }

    // ---------- 4b. 远端文件名白名单 ----------
    {
        check('标准历史版本名放行', lib.isSafeRemoteFilename('lingdong_nav_20261215-153000.json') === true);
        check('两个固定备份名放行',
            lib.isSafeRemoteFilename('lingdong_nav_backup.json') &&
            lib.isSafeRemoteFilename('lingdong_nav_auto_backup.json'));
        check('.. 穿越被挡', lib.isSafeRemoteFilename('../../evil.json') === false);
        check('斜杠被挡', lib.isSafeRemoteFilename('sub/lingdong_nav_backup.json') === false);
        check('反斜杠被挡', lib.isSafeRemoteFilename('..\\lingdong_nav_backup.json') === false);
        check('乱七八糟的文件名被挡',
            lib.isSafeRemoteFilename('readme.txt') === false &&
            lib.isSafeRemoteFilename('lingdong_nav_20261215.json') === false &&
            lib.isSafeRemoteFilename('') === false &&
            lib.isSafeRemoteFilename(null) === false);
    }

    // ---------- 5. 端到端：老备份（裸数组 + 脏数据）清洗后能落库 ----------
    {
        const s = makeSanitizer();
        const legacy = [
            { id: 'f', name: '旧目录', type: 'folder' },
            { id: 'b1', name: '旧书签', type: 'bookmark', url: 'https://old.example/a' },
            { id: 'b2', name: '坏书签', type: 'bookmark', url: 'javascript:void(0)' },
            { id: 'b3', name: '孤儿', type: 'bookmark', url: 'https://old.example/b', parentId: 'gone' }
        ];
        const extracted = lib.extractBackupList(legacy);
        const out = s.sanitizeItems(lib.migrateBackupList(extracted));
        check('老备份里合法的条目都进来了', out.items.length === 3, JSON.stringify(out.items.map(function(v) { return v.id; })));
        check('老备份里的坏网址被挡下', !out.items.some(function(v) { return v.id === 'b2'; }));
        check('老备份里的坏父级被清掉', out.items.find(function(v) { return v.id === 'b3'; }).parentId === undefined);
    }
});
