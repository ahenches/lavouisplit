function fmt(v, best) {
    if (v == null) return '<span class="dash">—</span>';
    return `<span class="${v === best ? 'gold' : ''}">${v}</span>`;
}

function fmtDate(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function render(attempts) {
    const rows = attempts.map((a, i) => ({
        n:        i + 1,
        split_20: a.split_20,
        split_10: (a.split_20 != null && a.split_10 != null) ? a.split_10 - a.split_20 : null,
        total:    a.split_10,
        final:    a.final,
        date:     a.date,
    }));

    const best20    = Math.max(...rows.map(r => r.split_20 ?? -Infinity));
    const best10d   = Math.max(...rows.map(r => r.split_10 ?? -Infinity));
    const bestFinal = Math.max(...rows.map(r => r.final    ?? -Infinity));

    document.getElementById('tbody').innerHTML = [...rows].reverse().map(r => `
        <tr>
            <td>attempt ${r.n}</td>
            <td>${fmt(r.split_20, best20)}</td>
            <td>${fmt(r.split_10, best10d)}</td>
            <td>${r.total ?? '<span class="dash">—</span>'}</td>
            <td>${fmt(r.final, bestFinal)}</td>
            <td style="color:#484f58;font-size:0.82rem">${fmtDate(r.date)}</td>
        </tr>`).join('');

    document.getElementById('info').textContent =
        `${rows.length} attempt${rows.length !== 1 ? 's' : ''} · updated ${new Date().toLocaleTimeString()}`;
}

function load() {
    chrome.storage.local.get('frenzy_attempts', (data) => {
        render(data.frenzy_attempts || []);
    });
}

// Live updates when a new attempt is saved from the popup
chrome.storage.onChanged.addListener((changes) => {
    if (changes.frenzy_attempts) {
        render(changes.frenzy_attempts.newValue || []);
    }
});

document.getElementById('clear-btn').addEventListener('click', () => {
    if (confirm('Clear all attempts?')) {
        chrome.storage.local.remove('frenzy_attempts', load);
    }
});

load();
