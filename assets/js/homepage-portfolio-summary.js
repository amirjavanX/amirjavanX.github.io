"use strict";

async function initialiseHomepagePortfolio() {

    const root = document.getElementById(
        "homepage-portfolio-summary"
    );

    if (!root) return;

    const content = document.getElementById(
        "homepage-portfolio-content"
    );

    const dateLabel = document.getElementById(
        "homepage-portfolio-date"
    );

    const tabs = root.querySelectorAll(
        "[data-summary-tab]"
    );

    const P = window.PublicPortfolioData;

    let data = null;
    let selected = "performance";

    function element(tag, text, className) {

        const node = document.createElement(tag);

        if (text !== undefined && text !== null) {
            node.textContent = String(text);
        }

        if (className) {
            node.className = className;
        }

        return node;
    }

    function clearContent() {

        if (window.Plotly) {

            const charts = content.querySelectorAll(
                ".homepage-summary-chart"
            );

            for (const chart of charts) {
                Plotly.purge(chart);
            }
        }

        content.replaceChildren();
    }

    function unavailable(message) {

        clearContent();

        content.append(
            element(
                "div",
                message,
                "homepage-summary-unavailable"
            )
        );
    }

    function metrics() {

        return data.reports.daily?.metrics || {};
    }

    function signed(value, formatter) {

        if (!P.finite(value)) {
            return "N/A";
        }

        return (
            (value > 0 ? "+" : "")
            + formatter(value)
        );
    }

    function metricCard(label, value, formatter) {

        const card = element(
            "div",
            undefined,
            "homepage-summary-metric"
        );

        const amount = element(
            "div",
            signed(value, formatter),
            "homepage-summary-value "
            + P.returnClass(value)
        );

        card.append(
            element(
                "div",
                label,
                "homepage-summary-label"
            ),
            amount
        );

        return card;
    }

    function renderPerformance() {

        const m = metrics();

        const grid = element(
            "div",
            undefined,
            "homepage-summary-metrics"
        );

        grid.append(
            metricCard(
                "Portfolio return",
                m.cumulative_return,
                P.percent
            ),

            metricCard(
                "Benchmark return",
                m.benchmark_cumulative_return,
                P.percent
            ),

            metricCard(
                "Excess return",
                m.cumulative_excess_return,
                P.percentagePoints
            ),

            metricCard(
                "Relative wealth",
                m.relative_wealth_return,
                P.percent
            )
        );

        content.append(grid);

        if (!window.Plotly) {

            content.append(
                element(
                    "p",
                    "Performance chart unavailable.",
                    "homepage-summary-note"
                )
            );

            return;
        }

        const chart = element(
            "div",
            undefined,
            "homepage-summary-chart"
        );

        content.append(chart);

        const tradingDates = new Set(
            (data.reports.daily?.period_returns || [])
                .map(row => row.date)
        );

        const history = data.history.filter(
            (row, index) =>
                index === 0
                || tradingDates.has(row.date)
                || index === data.history.length - 1
        );

        const dates = [
            "Base",
            ...history.map(row => row.date)
        ];

        const portfolio = [
            100,
            ...history.map(
                row => row.indexed_nav
            )
        ];

        const benchmark = [
            100,
            ...history.map(
                row => row.benchmark_indexed_nav
            )
        ];

        const tickPositions = [
            ...new Set([
                0,
                1,
                Math.floor(dates.length / 2),
                dates.length - 1
            ])
        ];

        const tickValues = tickPositions.map(
            i => dates[i]
        );

        const tickLabels = tickValues.map(value => {

            if (value === "Base") {
                return "Base";
            }

            return new Date(
                `${value}T00:00:00Z`
            ).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                timeZone: "UTC"
            });
        });

        Plotly.newPlot(
            chart,
            [
                {
                    type: "scatter",
                    mode: "lines",
                    name: "Portfolio",
                    x: dates,
                    y: portfolio,

                    line: {
                        color: "#142B45",
                        width: 1.3
                    },

                    hovertemplate:
                        "%{x}<br>%{y:.2f}"
                        + "<extra>Portfolio</extra>"
                },
                {
                    type: "scatter",
                    mode: "lines",
                    name: "Benchmark",
                    x: dates,
                    y: benchmark,

                    line: {
                        color: "#C07A32",
                        width: 1.3,
                        dash: "dash"
                    },

                    hovertemplate:
                        "%{x}<br>%{y:.2f}"
                        + "<extra>Benchmark</extra>"
                }
            ],
            {
                height: 180,
                autosize: true,

                paper_bgcolor: "#FFFFFF",
                plot_bgcolor: "#FFFFFF",

                margin: {
                    l: 34,
                    r: 24,
                    t: 8,
                    b: 48
                },

                font: {
                    family: "Arial, sans-serif",
                    size: 10,
                    color: "#475569"
                },

                xaxis: {
                    type: "category",
                    categoryorder: "array",
                    categoryarray: dates,
                    tickmode: "array",
                    tickvals: tickValues,
                    ticktext: tickLabels,
                    tickangle: 0,
                    showgrid: false,
                    fixedrange: true
                },

                yaxis: {
                    gridcolor: "#E7EBEF",
                    nticks: 4,
                    tickformat: ".1f",
                    fixedrange: true
                },

                legend: {
                    orientation: "h",
                    x: 0,
                    y: -0.25,
                    font: {
                        size: 9
                    }
                },

                shapes: [
                    {
                        type: "line",
                        xref: "paper",
                        x0: 0,
                        x1: 1,
                        y0: 100,
                        y1: 100,
                        layer: "below",
                        line: {
                            color: "#94A3B8",
                            width: 0.6,
                            dash: "dot"
                        }
                    }
                ],

                hovermode: "x unified"
            },
            {
                responsive: true,
                displayModeBar: false,
                displaylogo: false,
                scrollZoom: false
            }
        ).catch(error => {

            console.error(
                "Homepage chart failed:",
                error
            );

            if (chart.isConnected) {
                chart.textContent =
                    "Performance chart unavailable.";
            }
        });
    }

    function renderAnalytics() {

        const m = metrics();

        const statistics = [
            [
                "Annualised volatility",
                m.annualised_volatility,
                P.percent
            ],
            [
                "Tracking error",
                m.tracking_error,
                P.percent
            ],
            [
                "Sharpe ratio",
                m.sharpe_ratio,
                P.number
            ],
            [
                "Information ratio",
                m.information_ratio,
                P.number
            ],
            [
                "Maximum drawdown",
                m.maximum_drawdown,
                P.percent
            ],
            [
                "Market beta",
                m.beta,
                P.number
            ]
        ];

        const list = element(
            "div",
            undefined,
            "homepage-analytics-list"
        );

        for (const [label, value, formatter] of statistics) {

            const row = element(
                "div",
                undefined,
                "homepage-analytics-row"
            );

            row.append(
                element("span", label),

                element(
                    "strong",
                    formatter(value)
                )
            );

            list.append(row);
        }

        content.append(
            list,
            element(
                "p",
                "Daily sampling. N/A indicates an "
                + "unavailable statistic or insufficient "
                + "historical observations.",
                "homepage-summary-note"
            )
        );
    }

    function renderHoldings() {

        const composition = data.composition;

        const holdings = composition.holdings
            .map(row => ({
                label: row.ticker,
                name: row.name,
                weight: row.weight,
                type: "equity"
            }))
            .sort((a, b) =>
                (b.weight ?? 0) - (a.weight ?? 0)
            );

        holdings.push({
            label: "Cash",
            weight: composition.cash_weight,
            type: "cash"
        });

        if (composition.receivables_weight > 0) {

            holdings.push({
                label: "Dividend receivables",
                weight: composition.receivables_weight,
                type: "receivables"
            });
        }

        const list = element(
            "div",
            undefined,
            "homepage-holdings-list"
        );

        for (const holding of holdings) {

            const item = element(
                "div",
                undefined,
                "homepage-holding"
            );

            const heading = element(
                "div",
                undefined,
                "homepage-holding-heading"
            );

            const label = element(
                "span",
                holding.label
            );

            if (holding.name) {
                label.title = holding.name;
            }

            heading.append(
                label,
                element(
                    "strong",
                    P.percent(holding.weight)
                )
            );

            item.append(heading);

            if (
                P.finite(holding.weight)
                && holding.weight >= 0
                && holding.weight <= 1
            ) {

                const track = element(
                    "div",
                    undefined,
                    "homepage-allocation-track"
                );

                const bar = element(
                    "div",
                    undefined,
                    "homepage-allocation-bar "
                    + holding.type
                );

                bar.style.width =
                    `${holding.weight * 100}%`;

                track.append(bar);
                item.append(track);
            }

            list.append(item);
        }

        content.append(
            list,
            element(
                "p",
                "Allocation at the last verified "
                + "closing valuation.",
                "homepage-summary-note"
            )
        );
    }

    function render() {

        for (const tab of tabs) {

            const active =
                tab.dataset.summaryTab === selected;

            tab.classList.toggle(
                "active",
                active
            );

            tab.setAttribute(
                "aria-pressed",
                String(active)
            );
        }

        clearContent();

        if (!data || data.data_mode !== "actual_model") {

            unavailable(
                "Verified portfolio data are "
                + "currently unavailable."
            );

            return;
        }

        if (selected === "performance") {

            renderPerformance();

        } else if (selected === "analytics") {

            renderAnalytics();

        } else if (selected === "holdings") {

            renderHoldings();
        }
    }

    try {

        if (!P || typeof P.load !== "function") {

            throw new Error(
                "Portfolio data library unavailable."
            );
        }

        data = await P.load();

        if (data.data_mode !== "actual_model") {

            unavailable(
                "Verified portfolio publication pending."
            );

            return;
        }

        const valuation = new Date(
            `${data.valuation_date}T00:00:00Z`
        );

        dateLabel.textContent =
            "Valuation: "
            + valuation.toLocaleDateString(
                "en-GB",
                {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC"
                }
            );

        const basis = root.querySelector(
            ".homepage-portfolio-basis"
        );

        if (basis) {

            basis.textContent =
                "Hypothetical model portfolio"
                + " | "
                + data.base_currency
                + " | SPY benchmark";
        }

        for (const tab of tabs) {

            tab.addEventListener("click", () => {

                selected = tab.dataset.summaryTab;

                render();
            });
        }

        render();

    } catch (error) {

        console.error(
            "Homepage portfolio summary failed:",
            error
        );

        unavailable(
            "Verified portfolio data are "
            + "temporarily unavailable."
        );
    }
}


/* Add a direct article link to each publication. */

function initialiseHomepagePublications() {

    const listing = document.getElementById(
        "latest-publications"
    );

    if (!listing) return;

    for (
        const post
        of listing.querySelectorAll(".quarto-post")
    ) {

        if (
            post.querySelector(".homepage-read-research")
        ) {
            continue;
        }

        const title = post.querySelector(
            ".listing-title a"
        );

        const body = post.querySelector(".body");

        if (!title || !body || !title.href) {
            continue;
        }

        const link = document.createElement("a");

        link.href = title.href;

        link.textContent = "Read research \u2192";

        link.className = "homepage-read-research";

        link.setAttribute(
            "aria-label",
            "Read research: " + title.textContent.trim()
        );

        body.append(link);
    }
}


function initialiseHomepage() {

    initialiseHomepagePublications();

    initialiseHomepagePortfolio();
}


if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initialiseHomepage,
        { once: true }
    );

} else {

    initialiseHomepage();
}