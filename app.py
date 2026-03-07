"""
Score results viewer — reads captures/, OCRs scores, shows splits in a web UI.

Usage:
  pip install flask easyocr pillow
  python app.py   →   open http://localhost:5000
"""

from flask import Flask, jsonify, render_template_string
from pathlib import Path
import easyocr
import re

app      = Flask(__name__)
CAPTURES = Path("captures")

print("Loading OCR model…")
_reader  = easyocr.Reader(["en"], gpu=False)
print("Ready.")

_cache: dict[str, int] = {}


def _ocr(path: Path) -> int:
    if path.name in _cache:
        return _cache[path.name]
    results = _reader.readtext(str(path), allowlist="0123456789", detail=1)
    if results:
        best = max(results, key=lambda x: x[2])   # highest confidence
        digits = re.sub(r"\D", "", best[1])
        val = int(digits) if digits else 0
    else:
        val = 0
    print(f"[OCR] {path.name}: {[(r[1], round(r[2],2)) for r in results]} → {val}")
    _cache[path.name] = val
    return val


def _load() -> list[dict]:
    data: dict[int, dict] = {}
    for f in sorted(CAPTURES.glob("attempt*_*s.png")):
        m = re.match(r"attempt(\d+)_(\d+)s\.png", f.name)
        if not m:
            continue
        n, s = int(m.group(1)), int(m.group(2))
        data.setdefault(n, {})[s] = _ocr(f)

    rows = []
    for n in sorted(data):
        d    = data[n]
        s20  = d.get(20)
        s10  = d.get(10)
        rows.append({
            "n":        n,
            "split_20": s20,
            "split_10": (s10 - s20) if (20 in d and 10 in d) else None,
            "total":    s10,
            "final":    d.get(0),
        })
    return rows


@app.route("/api/results")
def api_results():
    return jsonify(_load())


@app.route("/")
def index():
    return render_template_string(HTML)


HTML = r"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Lavouisplit</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: #0d1117;
    color: #e6edf3;
    font-family: 'Segoe UI', system-ui, sans-serif;
    padding: 40px 48px;
  }
  h1 {
    font-size: 1.1rem;
    color: #8b949e;
    letter-spacing: .18em;
    text-transform: uppercase;
    margin-bottom: 28px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.95rem;
  }
  th {
    color: #8b949e;
    font-size: 0.72rem;
    letter-spacing: .08em;
    text-transform: uppercase;
    padding: 8px 20px;
    border-bottom: 2px solid #21262d;
    text-align: right;
  }
  th:first-child { text-align: left; }
  td {
    padding: 11px 20px;
    border-bottom: 1px solid #161b22;
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-size: 1rem;
  }
  td:first-child {
    text-align: left;
    color: #484f58;
    font-size: 0.82rem;
    letter-spacing: .04em;
  }
  tr:hover td { background: #161b22; }
  .gold  { color: #FFD700; font-weight: 700; }
  .dash  { color: #30363d; }
  .sub   { color: #8b949e; font-size: 0.75em; margin-left: 4px; }
  #footer { margin-top: 18px; font-size: 0.73rem; color: #30363d; }
</style>
</head>
<body>
<h1>Lavouisplit</h1>
<table>
  <thead>
    <tr>
      <th>#</th>
      <th>Score @20s<span class="sub">split 30→20</span></th>
      <th>Split 20→10</th>
      <th>Total @10s</th>
      <th>Final Score</th>
    </tr>
  </thead>
  <tbody id="tbody"></tbody>
</table>
<div id="footer">—</div>

<script>
const fmt = (v, best) => {
  if (v == null) return '<span class="dash">—</span>';
  return `<span class="${v === best ? 'gold' : ''}">${v}</span>`;
};

async function refresh() {
  const rows = await fetch('/api/results').then(r => r.json());

  const best20    = Math.max(...rows.map(r => r.split_20 ?? -Infinity));
  const best10    = Math.max(...rows.map(r => r.split_10 ?? -Infinity));
  const bestFinal = Math.max(...rows.map(r => r.final   ?? -Infinity));

  document.getElementById('tbody').innerHTML = [...rows].reverse().map(r => `
    <tr>
      <td>attempt ${r.n}</td>
      <td>${fmt(r.split_20, best20)}</td>
      <td>${fmt(r.split_10, best10)}</td>
      <td>${r.total ?? '<span class="dash">—</span>'}</td>
      <td>${fmt(r.final, bestFinal)}</td>
    </tr>`).join('');

  document.getElementById('footer').textContent =
    `${rows.length} attempt${rows.length !== 1 ? 's' : ''} · updated ${new Date().toLocaleTimeString()}`;
}

refresh();
setInterval(refresh, 2000);
</script>
</body>
</html>"""


if __name__ == "__main__":
    import webbrowser, threading
    threading.Timer(0.8, lambda: webbrowser.open("http://localhost:5000")).start()
    app.run(debug=False, port=5000)
