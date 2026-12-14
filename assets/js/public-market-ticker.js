
"use strict";

document.addEventListener(
    "DOMContentLoaded",
    async () => {

    const container = document.getElementById(
        "market-ticker"
    );

    if (!container) return;

    const P = window.PublicPortfolioData;

    const {
        element,
        dailyChange,
        returnClass,
        finite
    } = P;

    function statusStrip(message) {

        container.replaceChildren();

        const label = element(
            "a",
            "MODEL PORTFOLIO",
            "market-label"
        );

        label.href = "portfolio.html";

        const status = element(
            "span",
            message,
            "public-ticker-message"
        );

        container.append(
            label,
            status
        );
    }

    function renderTicker(data) {

        if (
            data.data_mode === "unavailable"
        ) {

            statusStrip(
                "Awaiting first verified valuation"
                + ` | Inception: ${data.inception_date}`
            );

            return;
        }

        const holdings = (
            data.composition.holdings
        );

        if (!holdings.length) {

            statusStrip(
                "No securities held"
                + ` | Valuation: ${data.valuation_date}`
            );

            return;
        }

        container.replaceChildren();

        const label = element(
            "a",
            "MODEL PORTFOLIO",
            "market-label"
        );

        label.href = "portfolio.html";

        const viewport = element(
            "div",
            undefined,
            "ticker-viewport public-ticker-viewport"
        );

        const group = element(
            "div",
            undefined,
            "public-ticker-group"
        );

        for (const holding of holdings) {

            const available = (
                holding.market_data_status === "available"
                && finite(holding.daily_change_pct)
                && typeof holding.market_as_of === "string"
            );

            const change = available
                ? holding.daily_change_pct
                : null;

            const item = element(
                "a",
                undefined,
                "market-item"
            );

            item.href = "portfolio.html";

            item.title = available
                ? `${holding.name} | ${holding.market_as_of}`
                : `${holding.name} | Price movement unavailable`;

            item.append(
                element(
                    "span",
                    holding.ticker,
                    "market-symbol"
                ),
                element(
                    "span",
                    dailyChange(change),
                    returnClass(change)
                )
            );

            group.append(item);
        }

        viewport.append(group);

        const status = element(
            "span",
            `NAV: ${data.valuation_date}`,
            "market-data-status"
        );

        container.append(
            label,
            viewport,
            status
        );
    }

    try {

        renderTicker(
            await P.load()
        );

    } catch (error) {

        console.error(
            "Public ticker unavailable:",
            error
        );

        statusStrip(
            "Verified market data unavailable"
        );
    }
});
