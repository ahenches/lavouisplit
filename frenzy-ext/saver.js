// Runs in the ISOLATED world — has access to chrome.storage.
// Receives attempts from content.js (MAIN world) via DOM CustomEvent.
document.addEventListener('__lavouisplit_save', (e) => {
    const attempt = e.detail;
    chrome.storage.local.get('frenzy_attempts', (data) => {
        const list = data.frenzy_attempts || [];
        list.push(attempt);
        chrome.storage.local.set({ frenzy_attempts: list });
    });
});
