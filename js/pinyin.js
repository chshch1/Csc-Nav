// 拼音首字母支持（离线、零依赖）
// 数据来源：Android AOSP HanziToPinyin 的 UNIHANS 边界表（Apache-2.0），
// 经 tiny-pinyin v1.3.2（MIT, Copyright (c) 2017 Creeper）整理后的拼音表取首字母。
// 原理：中文按拼音排序时，UNIHANS 里的 411 个边界字把汉字切成 411 段，
// 每段首字母固定。运行时用 Intl.Collator('zh-CN') 做二分查找定位段落即可，
// 不需要加载上万字的拼音字典，整个文件只有几 KB。
(function (global) {
    'use strict';

    var UNIHANS = '阿哎安肮凹八挀扳邦勹陂奔伻屄边灬憋汃冫癶峬嚓偲参仓撡冊嵾曽叉芆辿伥抄车抻阷吃充抽出欻揣巛刅吹旾逴呲匆凑粗汆崔邨搓咑呆丹当刀嘚扥灯氐甸刁爹丁丟东吺厾耑垖吨多妸诶奀鞥儿发帆匚飞分丰覅仏紑夫旮侅甘冈皋戈给根刯工勾估瓜乖关光归丨呙哈咍佄夯茠诃黒拫亨噷叿齁乎花怀欢巟灰昏吙丌加戋江艽阶巾坕冂丩凥姢噘军咔开刊忼尻匼肎劥空抠扝夸蒯宽匡亏坤扩垃来兰啷捞肋勒崚哩俩奁良撩毟拎伶溜囖龙瞜噜驴娈掠抡罗呣妈埋嫚牤猫么呅门甿咪宀喵乜民名谬摸哞毪嗯拏腉囡囔孬疒娞恁能妮拈娘鸟捏囜宁妞农羺奴女奻疟黁挪喔讴妑拍眅乓抛呸喷匉丕囨剽氕姘乒钋剖仆七掐千呛悄癿亲靑卭丘区峑缺夋呥穣娆惹人扔日茸厹邚挼堧婑瞤捼仨毢三桒掻閪森僧杀筛山伤弰奢申升尸収书刷衰闩双脽吮说厶忪捜苏狻夊孙唆他囼坍汤夲忑熥剔天旫帖厅囲偷凸湍推吞乇穵歪弯尣危昷翁挝乌夕虲仙乡灱些心星凶休吁吅削坃丫恹央幺倻一囙应哟佣优扜囦曰晕帀災兂匨傮则贼怎増扎捚沾张佋蜇贞争之中州朱抓拽专妆隹宒卓乲宗邹租钻厜尊昨兙';
    var INITIALS = 'aaaaabbbbbbbbbbbbbbbbcccccccccccccccccccccccccccccccccccdddddddddddddddddddddeeeeeffffffffffggggggggggggggggggghhhhhhhhhhhhhhhhhhhhjjjjjjjjjjjjjjkkkkkkkkkkkkkkkkkkllllllllllllllllllllllllllmmmmmmmmmmmmmmmmmmmmnnnnnnnnnnnnnnnnnnnnnnnnnnoopppppppppppppppppqqqqqqqqqqqqqqrrrrrrrrrrrrrrrsssssssssssssssssssssssssssssssssstttttttttttttttttttwwwwwwwwwxxxxxxxxxxxxxxyyyyyyyyyyyyyyyzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz?';

    var collator = null;
    var supportChecked = false;
    var supported = false;

    function getCollator() {
        if (supportChecked) return supported ? collator : null;
        supportChecked = true;
        try {
            if (typeof Intl !== 'undefined' && Intl.Collator) {
                var locales = ['zh-Hans-CN', 'zh-CN'];
                collator = new Intl.Collator(locales);
                supported = Intl.Collator.supportedLocalesOf(['zh-CN']).length === 1;
            }
        } catch (e) {
            supported = false;
        }
        return supported ? collator : null;
    }

    // 单个字符 → 首字母；非汉字或不在表内返回 ''
    function initialOfChar(ch) {
        if (!ch) return '';
        var code = ch.charCodeAt(0);
        if (code < 256) {
            return /[0-9a-z]/i.test(ch) ? ch.toLowerCase() : '';
        }
        var c = getCollator();
        if (!c) return '';
        var first = UNIHANS.charAt(0);
        var last = UNIHANS.charAt(UNIHANS.length - 1);
        if (c.compare(ch, first) < 0 || c.compare(ch, last) > 0) return '';
        var begin = 0;
        var end = UNIHANS.length - 1;
        var offset = -1;
        var cmp = 0;
        while (begin <= end) {
            offset = (begin + end) >> 1;
            cmp = c.compare(ch, UNIHANS.charAt(offset));
            if (cmp === 0) break;
            if (cmp > 0) begin = offset + 1;
            else end = offset - 1;
        }
        if (cmp < 0) offset -= 1;
        if (offset < 0) return '';
        var letter = INITIALS.charAt(offset);
        return letter === '?' ? '' : letter;
    }

    // 整串文本 → 首字母串（只保留汉字拼音首字母 + 英文字母数字，其余忽略）
    function initials(text) {
        if (!text) return '';
        var out = '';
        var str = String(text);
        for (var i = 0; i < str.length; i++) out += initialOfChar(str.charAt(i));
        return out;
    }

    var api = { initials: initials, initialOfChar: initialOfChar };

    if (typeof module === 'object' && module.exports) module.exports = api;
    global.CscPinyin = api;
})(typeof self !== 'undefined' ? self : this);
