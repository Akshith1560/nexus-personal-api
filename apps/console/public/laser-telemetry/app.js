"use strict";
(function () {
    const routes = [
        ["GET /health", 12, { status: "ok", storage: "postgres", version: "1.4" }],
        ["GET /ready", 19, { ready: true, redis: "pong", migrations: "head" }],
        ["POST /v1/notes", 48, { id: "note_demo_01", created: true }],
        ["GET /v1/search?q=api", 74, { hits: 3, took_ms: 74 }],
        ["POST /v1/ai/summarize", 142, { mode: "mock-offline", tokens: 84 }],
    ];
    let revealed = false, used = 71;
    const wf = document.getElementById("waterfall"), pl = document.getElementById("payload");
    const paint = (jit = 0) => {
        wf.innerHTML = "";
        routes.forEach(([path, ms, body]) => {
            const m = Math.max(4, ms + Math.round((Math.random() - 0.5) * jit));
            const row = document.createElement("button");
            row.className = "wf-row";
            row.type = "button";
            row.innerHTML = `<span>${path}</span><span class="bar-bg"><span class="bar-fill" style="width:${Math.min(100, m / 1.6)}%"></span></span><span style="text-align:right">${m}ms</span>`;
            row.onclick = () => {
                pl.textContent = JSON.stringify({ route: path, latency_ms: m, demo_body: body }, null, 2);
                used = Math.min(100, used + 1);
                document.getElementById("rl-val").textContent = `${used} / 100`;
                document
                    .getElementById("rl-arc")
                    .setAttribute("stroke-dashoffset", String(251.3 * (1 - used / 100)));
            };
            wf.appendChild(row);
        });
    };
    document.getElementById("burst-btn").onclick = () => {
        paint(24);
        pl.textContent = "// Trace burst refreshed (synthetic local telemetry).";
    };
    document.getElementById("tok-btn").onclick = (e) => {
        revealed = !revealed;
        document.getElementById("tok-txt").textContent = revealed
            ? "nx_demo_not_a_real_key_9f2a"
            : "nx_live_••••_••••_9f2a";
        e.currentTarget.textContent = revealed
            ? "Mask"
            : "Reveal Demo";
    };
    paint(0);
})();
