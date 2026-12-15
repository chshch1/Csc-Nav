// 浏览器级快捷键：把命令转交给当前标签页的导航页；
// 当前页不是导航页（没人监听）时，打开一个新标签页并带上 ?cmd= 参数再执行。
const NAV_COMMANDS = ['open-search', 'add-bookmark', 'toggle-select'];

function openNavWithCommand(command) {
    chrome.tabs.create({
        url: chrome.runtime.getURL('index.html?cmd=' + encodeURIComponent(command))
    });
}

chrome.commands.onCommand.addListener(function(command) {
    if (NAV_COMMANDS.indexOf(command) === -1) return;
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
        const tab = tabs && tabs[0];
        if (!tab || tab.id === undefined) {
            openNavWithCommand(command);
            return;
        }
        chrome.tabs.sendMessage(tab.id, { type: 'csc-nav-command', command: command }, function() {
            if (chrome.runtime.lastError) openNavWithCommand(command);
        });
    });
});
