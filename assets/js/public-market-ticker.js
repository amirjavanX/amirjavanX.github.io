"use strict";

document.addEventListener("DOMContentLoaded", async () => {

    const container = document.getElementById("market-ticker");

    if (!container) {
        return;
    }

    function element(tag, className, text) {

        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (text !== undefined) {
            node.textContent = text;
        }

        return node;
    }

    function validNumber(value) {

        return typeof value === "number"
            && Number.isFinite(value);
    }

    function changeLabel(value) {

        if (!validNumber(value)) {
            return "N/A";
        }

        const sign = value > 0 ? "+" : "";

        return `${sign}${value.toFixed(2)}%`;
    }

    function changeClass(value) {

        if (!validNumber(value) || value === 0) {
            return "ticker-neutral";
        }

        return value > 0
            ? "ticker-positive"
            : "ticker-negative";
    }

    function renderSecurity(item, showWeight) {

        const entry = element(
            "span",
            "ticker-security"
        );

        entry.append(
            element(
                "span",
                "ticker-identity",
                `${item.name} [${item.ticker}]`
            )
        );

        if ("daily_change_pct" in item) {

            entry.append(
                element(
                    "span",
                    changeClass(item.daily_change_pct),
                    changeLabel(item.daily_change_pct)
                )
            );
        }

        if (
            showWeight
            && "weight_pct" in item
        ) {

            const weight = validNumber(item.weight_pct)
                ? `${item.weight_pct.toFixed(1)}% wt.`
                : "Wt. N/A";

            entry.append(
                element(
                    "span",
                    "ticker-weight",
                    weight
                )
            );
        }

        if (item.quote_timestamp) {

            entry.title =
                `Market observation: ${item.quote_timestamp}`;
        }

        return entry;
    }

    function startMovingTicker(container, track) {

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    );

    let animationId = null;
    let lastTime = null;
    let position = 0;
    let cycleWidth = 0;
    let hovered = false;
    let focused = false;
    let pausedByUser = false;

    const speed = 100; // Pixels per second

    const viewport = element("div", "ticker-viewport");
    const moving = element("div", "ticker-moving");

    const duplicate = track.cloneNode(true);

    duplicate.setAttribute("aria-hidden", "true");

    moving.append(track, duplicate);
    viewport.append(moving);

    const pauseButton = element(
        "button",
        "ticker-pause",
        "Pause"
    );

    pauseButton.type = "button";
    pauseButton.setAttribute(
        "aria-label",
        "Pause automatic ticker movement"
    );

    container.replaceChildren(viewport, pauseButton);

    function isPaused() {

        return hovered
            || focused
            || pausedByUser
            || reducedMotion.matches
            || document.hidden;
    }

    function animate(timestamp) {

        if (lastTime === null) {
            lastTime = timestamp;
        }

        const elapsed = Math.min(
            (timestamp - lastTime) / 1000,
            0.1
        );

        lastTime = timestamp;

        if (!isPaused() && cycleWidth > 0) {

            position = (
                position + speed * elapsed
            ) % cycleWidth;

            moving.style.transform =
                `translateX(${-position}px)`;
        }

        animationId = requestAnimationFrame(animate);
    }

    function measure() {

        cycleWidth = track.getBoundingClientRect().width;

        const overflow =
            cycleWidth > viewport.clientWidth;

        duplicate.hidden =
            !overflow || reducedMotion.matches;

        pauseButton.hidden =
            !overflow || reducedMotion.matches;

        position = 0;
        moving.style.transform = "translateX(0px)";
        lastTime = null;

        if (animationId !== null) {

            cancelAnimationFrame(animationId);
            animationId = null;
        }

        viewport.style.overflowX =
            overflow && reducedMotion.matches
                ? "auto"
                : "hidden";

        if (overflow && !reducedMotion.matches) {

            animationId = requestAnimationFrame(animate);
        }
    }

    container.addEventListener("mouseenter", () => {
        hovered = true;
    });

    container.addEventListener("mouseleave", () => {
        hovered = false;
    });

    container.addEventListener("focusin", () => {
        focused = true;
    });

    container.addEventListener("focusout", event => {

        focused = container.contains(
            event.relatedTarget
        );
    });

    pauseButton.addEventListener("click", () => {

        pausedByUser = !pausedByUser;

        pauseButton.textContent =
            pausedByUser ? "Resume" : "Pause";

        pauseButton.setAttribute(
            "aria-label",
            pausedByUser
                ? "Resume automatic ticker movement"
                : "Pause automatic ticker movement"
        );
    });

    reducedMotion.addEventListener("change", measure);

    document.addEventListener("visibilitychange", () => {
        lastTime = null;
    });

    const observer = new ResizeObserver(measure);

    observer.observe(viewport);
    observer.observe(track);

    measure();
}


    function renderGroup(track, label, items, showWeight) {

        track.append(
            element("span", "ticker-group-label", label)
        );

        if (!items.length) {

            track.append(
                element(
                    "span",
                    "ticker-empty",
                    "No securities disclosed"
                )
            );

            return;
        }

        for (const item of items) {

            track.append(
                renderSecurity(item, showWeight)
            );
        }
    }

    try {

        const response = await fetch(
            "assets/data/market-ticker-public.json",
            { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error("Market snapshot unavailable");
        }

        const data = await response.json();

        if (
            data.schema_version !== 1
            || !Array.isArray(data.holdings)
            || !Array.isArray(data.watchlist)
        ) {

            throw new Error("Invalid market snapshot");
        }

        container.replaceChildren();

        const track = element(
            "div",
            "ticker-track"
        );

        renderGroup(
            track,
            "MODEL PORTFOLIO",
            data.holdings,
            true
        );

        track.append(
            element("span", "ticker-separator", "|")
        );

        renderGroup(
            track,
            "WATCHLIST",
            data.watchlist,
            false
        );

        if (data.generated_at) {

            const updated = element(
                "span",
                "ticker-update",
                (
                    data.status === "identities_only"
                        ? "Disclosure: "
                        : "Snapshot: "
                ) + new Date(
                    data.generated_at
                ).toLocaleString("en-GB")
            );

            track.append(updated);
        }

        startMovingTicker(container, track);

    } catch (error) {

        container.replaceChildren(
            element(
                "span",
                "ticker-empty",
                "Market monitoring unavailable"
            )
        );
    }
});