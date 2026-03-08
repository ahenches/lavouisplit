(function () {
    const CHECKPOINTS = [20, 10];

    let hit = new Set();
    let splits = {};
    let wasPlaying = false;
    let wasOver = false;

    function poll() {
        const G = window.G;
        if (!G || !G.curScreen) return;

        const screen = G.curScreen;
        if (!screen.getId || screen.getId() !== 'gameplay-frenzy') {
            wasPlaying = false;
            wasOver = false;
            return;
        }

        const launched = screen.launched;
        const isOver   = screen.isOver;
        const mode     = screen.mode;

        if (launched && !wasPlaying && !isOver) {
            hit = new Set();
            splits = {};
            wasPlaying = true;
            wasOver = false;
        }

        if (!launched || !wasPlaying) return;

        const timeLeft = mode.getTimeValue();
        const score    = mode.getScore();

        for (const cp of CHECKPOINTS) {
            if (!hit.has(cp) && timeLeft <= cp) {
                splits[cp] = score;
                hit.add(cp);
            }
        }

        if (isOver && !wasOver) {
            wasOver = true;
            splits[0] = score;
            // Send to the isolated world script via a DOM event
            document.dispatchEvent(new CustomEvent('__lavouisplit_save', {
                detail: {
                    date:     Date.now(),
                    split_20: splits[20] ?? null,
                    split_10: splits[10] ?? null,
                    final:    splits[0]  ?? null,
                }
            }));
        }
    }

    setInterval(poll, 100);
})();
