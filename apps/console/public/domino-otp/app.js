"use strict";
(() => {
    const WRONG = "482961";
    const VALID = "482916";
    const card = document.getElementById("card");
    const title = document.getElementById("title");
    const subtitle = document.getElementById("subtitle");
    const row = document.getElementById("dominoRow");
    const track = document.getElementById("track");
    const pendulum = document.getElementById("pendulum");
    const footer = document.getElementById("cardFooter");
    const verifiedPill = document.getElementById("verifiedPill");
    const replayBtn = document.getElementById("replayBtn");
    const timerEl = document.getElementById("timer");
    let busy = false;
    let tries = 2;
    let secs = 30;
    const tiles = Array.from({ length: 6 }, (_, i) => {
        const t = document.createElement("button");
        t.type = "button";
        t.className = "tile";
        t.setAttribute("aria-label", `Digit ${i + 1}`);
        t.addEventListener("click", () => {
            if (!busy)
                runSequence(WRONG, false);
        });
        row.appendChild(t);
        return t;
    });
    setInterval(() => {
        if (secs > 0 && !card.classList.contains("compact")) {
            secs -= 1;
            timerEl.textContent = `Resend in 0:${String(secs).padStart(2, "0")}`;
        }
    }, 1000);
    function wait(ms) {
        return new Promise((r) => setTimeout(r, ms));
    }
    function resetTiles(keepErr = false) {
        card.classList.remove("compact");
        row.classList.remove("flat");
        verifiedPill.hidden = true;
        replayBtn.hidden = true;
        footer.hidden = false;
        track.classList.remove("err");
        title.textContent = "Enter the 6-digit code";
        title.classList.remove("error");
        if (!keepErr)
            subtitle.innerHTML =
                "Sent to <strong>+91 98</strong>••••<strong>821</strong>";
        tiles.forEach((t) => {
            t.textContent = "";
            t.className = "tile";
        });
        pendulum.classList.remove("swing");
    }
    async function runSequence(code, isValid) {
        if (busy)
            return;
        busy = true;
        resetTiles(false);
        footer.hidden = true;
        subtitle.textContent = "Checking the code...";
        for (let i = 0; i < 6; i++) {
            tiles[i].textContent = code[i];
            await wait(80);
        }
        // Swing silver wrecking ball forward
        await wait(160);
        pendulum.classList.add("swing");
        await wait(240);
        if (!isValid) {
            track.classList.add("err");
            tiles.forEach((t) => t.classList.add("error"));
            title.textContent = "Wrong code";
            title.classList.add("error");
            subtitle.innerHTML = `<span class="bad">482 961</span> didn't match • ${tries} tries left`;
            await wait(1150);
            pendulum.classList.remove("swing");
            resetTiles(true);
            tiles[0].textContent = "4";
            busy = false;
            return;
        }
        // Valid emerald domino chain topple
        for (let i = 0; i < 6; i++) {
            tiles[i].classList.add("ok");
            await wait(95);
        }
        await wait(420);
        row.classList.add("flat");
        card.classList.add("compact");
        await wait(260);
        title.textContent = "You're in";
        subtitle.textContent = "This device is now trusted.";
        verifiedPill.hidden = false;
        replayBtn.hidden = false;
        busy = false;
    }
    document.getElementById("wrongBtn").addEventListener("click", () => runSequence(WRONG, false));
    document.getElementById("pasteBtn").addEventListener("click", () => runSequence(VALID, true));
    replayBtn.addEventListener("click", () => {
        secs = 30;
        resetTiles(false);
    });
    verifiedPill.addEventListener("click", () => {
        secs = 30;
        resetTiles(false);
    });
})();
