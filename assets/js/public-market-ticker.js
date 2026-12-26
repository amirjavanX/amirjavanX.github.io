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

    function renderSecurity(item, showWeight, metadata) {
    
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

            const available = validNumber(
                item.weight_pct
            );

            const weight = available
                ? `${item.weight_pct.toFixed(1)}% wt.`
                : "Wt. N/A";

            const weightNode = element(
                "span",
                "ticker-weight",
                weight
            );

            if (available && metadata?.weight_as_of) {

                const basis =
                    metadata.weight_basis;

                const timestamp = new Date(
                    metadata.weight_as_of
                );

                const date = timestamp.toLocaleDateString(
                    "en-GB",
                    {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        timeZone: "UTC"
                    }
                );

                if (basis === "verified_accounting") {

                    weightNode.title =
                        "Verified accounting allocation: "
                        + date;

                    weightNode.textContent += (
                        ` (${timestamp.toLocaleDateString(
                            "en-GB",
                            {
                                day: "numeric",
                                month: "short",
                                timeZone: "UTC"
                            }
                        )})`
                    );

                } else {

                    weightNode.title =
                        "Indicative marked allocation. "
                        + "Calculated: "
                        + timestamp.toLocaleString(
                            "en-GB",
                            { timeZone: "UTC" }
                        )
                        + " UTC";
                }
            }

            entry.append(weightNode);
        }

        if (item.quote_timestamp) {

            const timestamp = new Date(
                item.quote_timestamp
            );

            if (
                Number.isFinite(timestamp.getTime())
            ) {

                entry.title =
                    "Latest available market observation: "
                    + timestamp.toLocaleString("en-GB", {
                        timeZone: "UTC"
                    })
                    + " UTC";

                const ageHours = (
                    Date.now() - timestamp.getTime()
                ) / 3600000;

                if (ageHours > 8) {

                    entry.append(
                        element(
                            "span",
                            "ticker-retained",
                            timestamp.toLocaleDateString(
                                "en-GB",
                                {
                                    day: "numeric",
                                    month: "short",
                                    timeZone: "UTC"
                                }
                            )
                        )
                    );
                }
            }
        }

        return entry;
    }

        function startMovingTicker(container, track) {

        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        const viewport = element(
            "div",
            "ticker-viewport"
        );

        const moving = element(
            "div",
            "ticker-moving"
        );

        const copies = [];

        moving.append(track);
        viewport.append(moving);

        viewport.tabIndex = 0;

        viewport.setAttribute(
            "aria-label",
            "Scrollable portfolio and watchlist ticker"
        );

        const pauseButton = element(
            "button",
            "ticker-pause",
            "Pause"
        );

        pauseButton.type = "button";

        container.replaceChildren(
            viewport,
            pauseButton
        );

        const speed = 38;

        let cycleWidth = 0;
        let overflow = false;
        let hovered = false;
        let focused = false;
        let dragging = false;
        let pausedByUser = false;

        let pointerId = null;
        let dragStartX = 0;
        let dragStartScroll = 0;

        let lastTime = null;
        let animationId = null;
        let position = 0;

        function normalise(value) {

            if (cycleWidth <= 0) return 0;

            return (
                (value % cycleWidth)
                + cycleWidth
            ) % cycleWidth;
        }

        function isPaused() {

            return hovered
                || focused
                || dragging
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

            if (!container.isConnected) {

                observer.disconnect();

                return;
            }

            if (
                !isPaused()
                && overflow
                && cycleWidth > 0
            ) {

                position = normalise(
                    position + speed * elapsed
                );

                viewport.scrollLeft = position;

            } else {

                position = viewport.scrollLeft;
            }

            animationId = requestAnimationFrame(
                animate
            );
        }

        function measure() {

            if (animationId !== null) {

                cancelAnimationFrame(animationId);
                animationId = null;
            }

            for (const copy of copies) {
                copy.remove();
            }

            copies.length = 0;

            pauseButton.hidden = reducedMotion.matches;

            cycleWidth =
                track.getBoundingClientRect().width;

            const viewportWidth =
                viewport.clientWidth;

            if (
                cycleWidth <= 0
                || viewportWidth <= 0
            ) {

                overflow = false;
                return;
            }

            if (!reducedMotion.matches) {

                const requiredCopies = Math.ceil(
                    viewportWidth / cycleWidth
                ) + 1;

                for (
                    let i = 0;
                    i < requiredCopies;
                    i++
                ) {

                    const copy = track.cloneNode(true);

                    copy.setAttribute(
                        "aria-hidden",
                        "true"
                    );

                    copies.push(copy);
                    moving.append(copy);
                }
            }

            overflow = (
                !reducedMotion.matches
                || cycleWidth > viewportWidth
            );

            viewport.classList.toggle(
                "ticker-draggable",
                overflow
            );

            position = reducedMotion.matches
                ? Math.min(
                    viewport.scrollLeft,
                    Math.max(
                        0,
                        cycleWidth - viewportWidth
                    )
                )
                : normalise(viewport.scrollLeft);

            viewport.scrollLeft = position;

            lastTime = null;

            if (
                overflow
                && !reducedMotion.matches
            ) {

                animationId = requestAnimationFrame(
                    animate
                );
            }
        }

        container.addEventListener(
            "mouseenter",
            () => {
                hovered = true;
            }
        );

        container.addEventListener(
            "mouseleave",
            () => {
                hovered = false;
                lastTime = null;
            }
        );

        container.addEventListener(
            "focusin",
            () => {
                focused = true;
            }
        );

        container.addEventListener(
            "focusout",
            event => {

                focused = container.contains(
                    event.relatedTarget
                );
            }
        );

        viewport.addEventListener(
            "pointerdown",
            event => {

                if (
                    !overflow
                    || event.button !== 0
                    || event.pointerType === "touch"
                ) {
                    return;
                }

                dragging = true;
                pointerId = event.pointerId;

                dragStartX = event.clientX;

                dragStartScroll = viewport.scrollLeft;

                viewport.setPointerCapture(pointerId);

                viewport.classList.add(
                    "ticker-dragging"
                );

                event.preventDefault();
            }
        );

        viewport.addEventListener(
            "pointermove",
            event => {

                if (
                    !dragging
                    || event.pointerId !== pointerId
                ) {
                    return;
                }

                const distance = (
                    event.clientX - dragStartX
                );

                const next = (
                    dragStartScroll - distance
                );

                viewport.scrollLeft = (
                    reducedMotion.matches
                        ? next
                        : normalise(next)
                );

                position = viewport.scrollLeft;
            }
        );

        function stopDragging(event) {

            if (event.pointerId !== pointerId) {
                return;
            }

            dragging = false;

            viewport.classList.remove(
                "ticker-dragging"
            );

            if (
                viewport.hasPointerCapture(pointerId)
            ) {

                viewport.releasePointerCapture(
                    pointerId
                );
            }

            pointerId = null;

            position = viewport.scrollLeft;

            lastTime = null;
        }

        viewport.addEventListener(
            "pointerup",
            stopDragging
        );

        viewport.addEventListener(
            "pointercancel",
            stopDragging
        );

        viewport.addEventListener(
            "lostpointercapture",
            stopDragging
        );

        pauseButton.addEventListener(
            "click",
            () => {

                pausedByUser = !pausedByUser;

                pauseButton.textContent = (
                    pausedByUser
                        ? "Resume"
                        : "Pause"
                );

                pauseButton.setAttribute(
                    "aria-pressed",
                    String(pausedByUser)
                );

                lastTime = null;
            }
        );

        reducedMotion.addEventListener(
            "change",
            measure
        );

        document.addEventListener(
            "visibilitychange",
            () => {
                lastTime = null;
            }
        );

        const observer = new ResizeObserver(measure);

        observer.observe(viewport);
        observer.observe(track);

        measure();
    }


    function renderGroup(track, label, items, showWeight, metadata) {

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
                renderSecurity(item, showWeight, metadata)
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
            true,
            data
        );

        track.append(
            element("span", "ticker-separator", "|")
        );

        renderGroup(
            track,
            "WATCHLIST",
            data.watchlist,
            false,
            data
        );

        track.append(
            element(
                "span",
                "ticker-separator",
                " | "
            )
        );

        const metadata = document.getElementById(
            "market-ticker-meta"
        );

        if (metadata) {

            metadata.textContent = "";

            const items = [
                ...data.holdings,
                ...data.watchlist
            ];

            const timestamps = items
                .filter(item => item.quote_timestamp)
                .map(item =>
                    new Date(item.quote_timestamp)
                )
                .filter(timestamp =>
                    Number.isFinite(timestamp.getTime())
                );

            function formatTimestamp(timestamp) {

                return timestamp.toLocaleString(
                    "en-GB",
                    {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: false,
                        timeZone: "UTC"
                    }
                ) + " UTC";
            }

            if (timestamps.length) {

                const latest = new Date(
                    Math.max(
                        ...timestamps.map(
                            timestamp => timestamp.getTime()
                        )
                    )
                );

                metadata.textContent =
                    "Latest quote: "
                    + formatTimestamp(latest);

                if (data.generated_at) {

                    const generated = new Date(
                        data.generated_at
                    );

                    if (
                        Number.isFinite(
                            generated.getTime()
                        )
                    ) {

                        metadata.title =
                            "Snapshot prepared: "
                            + formatTimestamp(generated);
                    }
                }

            } else {

                metadata.textContent =
                    "Market observations unavailable";
            }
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