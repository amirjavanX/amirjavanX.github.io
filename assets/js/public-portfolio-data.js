
"use strict";

window.PublicPortfolioData = (() => {

    const endpoint = "assets/data/portfolio-public.json";

    const modes = new Set([
        "unavailable",
        "actual_model"
    ]);

    const frequencies = new Set([
        "daily",
        "weekly",
        "monthly"
    ]);

    function finite(value) {

        return typeof value === "number"
            && Number.isFinite(value);
    }

    function validDate(value) {

        if (
            typeof value !== "string"
            || !/^\d{4}-\d{2}-\d{2}$/.test(value)
        ) {

            return false;
        }

        const parsed = new Date(
            `${value}T00:00:00Z`
        );

        return Number.isFinite(
            parsed.getTime()
        ) && parsed.toISOString().slice(0, 10)
            === value;
    }

    function validate(data) {

        if (
            !data
            || data.schema_version !== 1
            || !modes.has(data.data_mode)
            || data.portfolio_type !== "model"
            || data.base_currency !== "USD"
            || !validDate(data.inception_date)
        ) {

            throw new Error(
                "Invalid public portfolio dataset."
            );
        }

        if (
            !data.benchmark
            || data.benchmark.security_id
                !== "ARCX:SPY"
        ) {

            throw new Error(
                "Invalid portfolio benchmark."
            );
        }

        if (data.data_mode === "unavailable") {

            return data;
        }

        if (
            !validDate(data.valuation_date)
            || data.valuation_date
                < data.inception_date
            || !Array.isArray(data.history)
            || !data.history.length
            || !data.reports
            || !data.composition
            || !Array.isArray(
                data.composition.holdings
            )
            || !data.attribution
            || data.attribution.status
                !== "reconciled"
            || !data.watchlist
            || !Array.isArray(data.watchlist.items)
        ) {

            throw new Error(
                "Incomplete actual portfolio dataset."
            );
        }

        let previous = null;

        for (const row of data.history) {

            if (
                !validDate(row.date)
                || (
                    previous !== null
                    && row.date <= previous
                )
                || !finite(row.indexed_nav)
                || row.indexed_nav <= 0
                || !finite(
                    row.benchmark_indexed_nav
                )
                || row.benchmark_indexed_nav <= 0
            ) {

                throw new Error(
                    "Invalid portfolio history."
                );
            }

            previous = row.date;
        }

        if (
            data.history[0].date
                !== data.inception_date
            || previous !== data.valuation_date
        ) {

            throw new Error(
                "Portfolio reporting dates differ."
            );
        }

        if (
            !Object.keys(data.reports).length
        ) {

            throw new Error(
                "Public analytics unavailable."
            );
        }

        for (
            const [frequency, report]
            of Object.entries(data.reports)
        ) {

            if (
                !frequencies.has(frequency)
                || report.frequency !== frequency
                || !report.metrics
                || !Array.isArray(
                    report.period_returns
                )
            ) {

                throw new Error(
                    "Invalid reporting frequency."
                );
            }
        }

        if (
            data.composition.valuation_date
                !== data.valuation_date
        ) {

            throw new Error(
                "Portfolio composition is inconsistent."
            );
        }

        return data;
    }

    async function load() {

        const response = await fetch(
            endpoint,
            {
                cache: "no-store",
                credentials: "same-origin",
                signal: AbortSignal.timeout(15000)
            }
        );

        if (!response.ok) {

            throw new Error(
                `Portfolio request failed: ${response.status}`
            );
        }

        return validate(
            await response.json()
        );
    }

    async function loadMarketObservations() {

        try {

            const response = await fetch(
                "assets/data/market-ticker-public.json",
                {
                    cache: "no-store",
                    credentials: "same-origin",
                    signal: AbortSignal.timeout(15000)
                }
            );

            if (!response.ok) {

                throw new Error(
                    "Market observations unavailable."
                );
            }

            const payload = await response.json();

            if (
                payload.schema_version !== 1
                || !Array.isArray(payload.holdings)
                || !Array.isArray(payload.watchlist)
            ) {

                throw new Error(
                    "Invalid market observation dataset."
                );
            }

            const observations = new Map();

            for (const row of [
                ...payload.holdings,
                ...payload.watchlist
            ]) {

                if (
                    typeof row.security_id !== "string"
                    || !finite(row.daily_change_pct)
                    || row.daily_change_pct < -100
                    || typeof row.quote_timestamp !== "string"
                ) {

                    continue;
                }

                const timestamp = new Date(
                    row.quote_timestamp
                );

                if (
                    !Number.isFinite(timestamp.getTime())
                    || timestamp.getTime() > Date.now()
                ) {

                    continue;
                }

                const existing = observations.get(
                    row.security_id
                );

                if (
                    !existing
                    || timestamp.getTime()
                        > new Date(
                            existing.quote_timestamp
                        ).getTime()
                ) {

                    observations.set(
                        row.security_id,
                        row
                    );
                }
            }

            return observations;

        } catch (error) {

            console.warn(
                "Market observation service:",
                error
            );

            return new Map();
        }
    }

    function number(value, decimals = 2) {

        return finite(value)
            ? value.toFixed(decimals)
            : "N/A";
    }

    function percent(value) {

        return finite(value)
            ? `${(100 * value).toFixed(2)}%`
            : "N/A";
    }

    function percentagePoints(value) {

        return finite(value)
            ? `${(100 * value).toFixed(2)} pp`
            : "N/A";
    }

    function dailyChange(value) {

        if (!finite(value)) return "N/A";

        return (
            (value > 0 ? "+" : "")
            + value.toFixed(2)
            + "%"
        );
    }

    function returnClass(value) {

        if (!finite(value)) {
            return "neutral-return";
        }

        if (value > 0) {
            return "positive-return";
        }

        if (value < 0) {
            return "negative-return";
        }

        return "neutral-return";
    }

    function element(
        tag,
        text,
        className
    ) {

        const node = document.createElement(tag);

        if (
            text !== undefined
            && text !== null
        ) {

            node.textContent = String(text);
        }

        if (className) {

            node.className = className;
        }

        return node;
    }

    return Object.freeze({
        load,
        validate,
        finite,
        number,
        percent,
        percentagePoints,
        dailyChange,
        returnClass,
        element,
        loadMarketObservations,
    });

})();
