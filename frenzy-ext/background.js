// Clicking the extension icon opens the history page as a full tab.
chrome.action.onClicked.addListener(() => {
    chrome.tabs.create({ url: chrome.runtime.getURL('history.html') });
});
