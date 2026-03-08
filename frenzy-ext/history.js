function fmt(v, best) {
    if (v == null) return '<span class="dash">—</span>';
    return `<span class="${v === best ? 'gold' : ''}">${v}</span>`;
}

function fmtDate(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function render(attempts, totalCount) {
    const rows = attempts.map((a, i) => ({
        n:        a.n ?? i + 1,
        date_key: a.date,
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
            <td><button class="del" data-key="${r.date_key}" title="Delete">×</button></td>
        </tr>`).join('');

    document.querySelectorAll('.del').forEach(btn => {
        btn.addEventListener('click', () => deleteAttempt(Number(btn.dataset.key)));
    });

    const shown = rows.length;
    const total = totalCount ?? shown;
    document.getElementById('info').textContent =
        `${shown} attempt${shown !== 1 ? 's' : ''} shown · ${total} total · updated ${new Date().toLocaleTimeString()}`;
}

function deleteAttempt(dateKey) {
    chrome.storage.local.get(['frenzy_attempts', 'frenzy_count'], (data) => {
        const list = (data.frenzy_attempts || []).filter(a => a.date !== dateKey);
        chrome.storage.local.set({ frenzy_attempts: list }, load);
    });
}

function load() {
    chrome.storage.local.get(['frenzy_attempts', 'frenzy_count'], (data) => {
        render(data.frenzy_attempts || [], data.frenzy_count || 0);
    });
}

chrome.storage.onChanged.addListener((changes) => {
    if (changes.frenzy_attempts || changes.frenzy_count) load();
});

document.getElementById('clear-btn').addEventListener('click', () => {
    if (confirm('Clear all attempts? The attempt counter will be kept.')) {
        chrome.storage.local.remove('frenzy_attempts', load);
    }
});

load();
