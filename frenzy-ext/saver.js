// Runs in the ISOLATED world — has access to chrome.storage.
// Receives attempts from content.js (MAIN world) via DOM CustomEvent.
document.addEventListener('__lavouisplit_save', (e) => {
    const attempt = e.detail;
    chrome.storage.local.get(['frenzy_attempts', 'frenzy_count'], (data) => {
        const list  = data.frenzy_attempts || [];
        const count = (data.frenzy_count  || 0) + 1;
        attempt.n = count;
        list.push(attempt);
        chrome.storage.local.set({ frenzy_attempts: list, frenzy_count: count });
    });
});
