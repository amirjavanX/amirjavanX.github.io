
"use strict";

async function initialisePortfolioDashboard() {

    const root = document.getElementById(
        "institutional-dashboard"
    );

    if (!root) return;

    const P = window.PublicPortfolioData;

        if (!P || typeof P.load !== "function") {

        root.textContent =
            "Portfolio data service could not be loaded.";

        console.error(
            "PublicPortfolioData is unavailable."
        );

        return;
    }

    const {
        element,
        number,
        percent,
        percentagePoints,
        finite,
        dailyChange,
        returnClass
    } = P;

    const colours = {
        navy: "#142B45",
        teal: "#286C80",
        grey: "#64748B",
        light: "#7796B3",
        green: "#167447",
        red: "#B42318",
        gold: "#B39A60",
        benchmark: "#C07A32"
    };

    const tabs = [
        "Performance",
        "Risk",
        "Attribution",
        "Factors",
        "Holdings",
        "Watchlist"
    ];

    const state = {
        tab: "Performance",
        frequency: "daily",
        performanceChart: "indexed",
        factorModel: "FF6",
        factorSubject: "portfolio",
        rollingWindow: null,
        rollingMetric: "annualised_volatility"
    };

    const percentMetrics = new Set([
        "cumulative_return",
        "benchmark_cumulative_return",
        "relative_wealth_return",
        "sample_cumulative_return",
        "sample_benchmark_return",
        "annualised_return",
        "benchmark_annualised_return",
        "annualised_volatility",
        "benchmark_annualised_volatility",
        "downside_deviation",
        "tracking_error",
        "maximum_drawdown",
        "benchmark_maximum_drawdown",
        "historical_var",
        "historical_expected_shortfall",
        "jensen_alpha",
        "mean_period_return",
        "best_period_return",
        "worst_period_return",
        "positive_period_ratio"
    ]);

    const metricLabels = {
        cumulative_return: "Portfolio return",
        benchmark_cumulative_return: "Benchmark return",
        cumulative_excess_return: "Excess return",
        relative_wealth_return: "Relative wealth return",
        annualised_return: "Annualised return",
        benchmark_annualised_return: "Benchmark annualised return",
        annualised_volatility: "Annualised volatility",
        benchmark_annualised_volatility: "Benchmark volatility",
        tracking_error: "Tracking error",
        sharpe_ratio: "Sharpe ratio",
        sortino_ratio: "Sortino ratio",
        information_ratio: "Information ratio",
        maximum_drawdown: "Maximum drawdown",
        benchmark_maximum_drawdown: "Benchmark maximum drawdown",
        beta: "Market beta",
        jensen_alpha: "Jensen's alpha",
        historical_var: "Historical VaR",
        historical_expected_shortfall: "Expected shortfall",
        correlation: "Correlation",
        r_squared: "R-squared",
        calmar_ratio: "Calmar ratio",
        downside_deviation: "Downside deviation"
    };

    const effectLabels = {
        gross_security_pnl: "Gross security return",
        economic_dividend_income: "Dividend income",
        transaction_cost_drag: "Transaction cost drag",
        benchmark_return_offset: "Benchmark return offset",
        risk_free: "Risk-free return",
        alpha: "Alpha",
        residual: "Residual",
        ALPHA: "Alpha",
        MKT: "Market",
        SMB: "Size",
        HML: "Value",
        RMW: "Profitability",
        CMA: "Investment",
        MOM: "Momentum"
    };

    let data;
    let content;
    let tabBar;
    let marketObservations = new Map();

    function marketObservation(row) {

        const observation = marketObservations.get(
            row.security_id
        );

        if (
            !observation
            || observation.ticker !== row.ticker
            || observation.name !== row.name
        ) {

            return {};
        }

        return observation;
    }

    function marketObservationDate(observation) {

        if (!observation.quote_timestamp) {

            return "N/A";
        }

        return new Date(
            observation.quote_timestamp
        ).toLocaleDateString(
            "en-GB",
            {
                day: "2-digit",
                month: "short",
                year: "numeric",
                timeZone: "UTC"
            }
        );
    }

    function label(key) {

        return metricLabels[key]
            || key.replaceAll("_", " ");
    }

    function metricValue(key, value) {

        if (
            key === "cumulative_excess_return"
            || key === "annualised_excess_return"
        ) {

            return percent(value);
        }

        if (percentMetrics.has(key)) {

            return percent(value);
        }

        return number(value, 3);
    }

    function note(text) {

        return element(
            "p",
            text,
            "public-portfolio-note"
        );
    }

    function report() {

        return data.reports[
            state.frequency
        ];
    }

    function section(title) {

        const node = element(
            "section",
            undefined,
            "public-portfolio-section"
        );

        node.append(
            element("h3", title)
        );

        content.append(node);

        return node;
    }

    function metrics(keys) {

        const grid = element(
            "div",
            undefined,
            "public-metric-grid"
        );

        if (state.tab === "Performance") {

            grid.classList.add(
                "public-performance-metrics"
            );
        }

        const signedMetrics = new Set([
            "cumulative_return",
            "benchmark_cumulative_return",
            "cumulative_excess_return",
            "relative_wealth_return"
        ]);

        for (const key of keys) {

            const value = report().metrics[key];

            const card = element(
                "div",
                undefined,
                "public-metric-card"
            );

            const metric = element(
                "div",
                metricValue(key, value),
                "public-metric-value"
            );

            if (signedMetrics.has(key)) {

                metric.classList.add(
                    returnClass(value)
                );
            }

            card.append(
                element(
                    "div",
                    label(key),
                    "public-metric-label"
                ),
                metric
            );

            grid.append(card);
        }

        content.append(grid);
    }
    
    function table(parent, headers, rows) {

        const wrapper = element(
            "div",
            undefined,
            "public-table-wrapper"
        );

        const node = element(
            "table",
            undefined,
            "table public-portfolio-table"
        );

        const head = element("thead");
        const heading = element("tr");

        for (const header of headers) {

            heading.append(
                element("th", header)
            );
        }

        head.append(heading);

        const body = element("tbody");

        for (const row of rows) {

            const tr = element("tr");

            for (const value of row) {

                tr.append(
                    element(
                        "td",
                        value ?? "N/A"
                    )
                );
            }

            body.append(tr);
        }

        node.append(head, body);
        wrapper.append(node);
        parent.append(wrapper);
    }

    function chart(parent, traces, layout = {}) {

        const node = element(
            "div",
            undefined,
            "public-portfolio-chart"
        );

        parent.append(node);

        if (!window.Plotly) {

            node.textContent =
                "Charting library unavailable.";

            return;
        }

        const performanceChart = parent.classList.contains(
            "public-performance-chart-card"
        );

        const availableHeight =
            window.innerHeight
            - node.getBoundingClientRect().top
            - 24;

        const chartHeight = performanceChart
            ? Math.max(
                240,
                Math.min(
                    400,
                    Math.floor(availableHeight)
                )
            )
            : 380;

        const baseLayout = {
            autosize: true,
            height: chartHeight,
            paper_bgcolor: "#FFFFFF",
            plot_bgcolor: "#FFFFFF",

            font: {
                family: "Arial, sans-serif",
                size: 11,
                color: "#263238"
            },

            margin: performanceChart
                ? {
                    l: 55,
                    r: 16,
                    t: 8,
                    b: 45
                }
                : {
                    l: 70,
                    r: 25,
                    t: 25,
                    b: 65
                },

            legend: {
                orientation: "h",
                x: 0,
                y: -0.16,
                font: {
                    size: 11
                }
            },

            hovermode: "x unified",

            xaxis: {
                autorange: true,
                gridcolor: "#E7EBEF",
                automargin: true
            },

            yaxis: {
                autorange: true,
                gridcolor: "#E7EBEF",
                automargin: true
            }
        };

        const finalLayout = {
            ...baseLayout,
            ...layout,

            xaxis: {
                ...baseLayout.xaxis,
                ...(layout.xaxis || {})
            },

            yaxis: {
                ...baseLayout.yaxis,
                ...(layout.yaxis || {})
            }
        };

        Plotly.newPlot(
            node,
            traces,
            finalLayout,
            {
                responsive: true,
                displaylogo: false,
                scrollZoom: false,
                displayModeBar: false
            }
        ).catch(error => {

            console.error(
                "Portfolio chart failed:",
                error
            );

            node.textContent =
                "Chart temporarily unavailable.";
        });
    }

    function trace(
        name,
        dates,
        values,
        colour,
        dash = "solid"
    ) {

        const mode = dates.length <= 10
            ? "lines+markers"
            : "lines";

        return {
            type: "scatter",
            mode,
            name,

            x: dates,
            y: values,

            connectgaps: false,

            line: {
                color: colour,
                width: 1.4,
                dash
            },

            marker: {
                color: colour,
                size: 4
            }
        };
    }

    function selectControl(
        parent,
        title,
        options,
        selected,
        callback
    ) {

        const wrapper = element(
            "label",
            undefined,
            "public-control"
        );

        wrapper.append(
            element("span", title)
        );

        const select = element(
            "select",
            undefined,
            "form-select form-select-sm"
        );

        for (const option of options) {

            const node = element(
                "option",
                option.label
            );

            node.value = option.value;

            if (
                option.value === selected
            ) {

                node.selected = true;
            }

            select.append(node);
        }

        select.addEventListener(
            "change",
            () => callback(select.value)
        );

        wrapper.append(select);
        parent.append(wrapper);
    }

    function showUnavailable() {

        root.replaceChildren();

        const panel = element(
            "section",
            undefined,
            "public-portfolio-state"
        );

        panel.append(
            element(
                "h2",
                "Portfolio publication pending"
            ),
            note(
                "Verified portfolio analytics "
                + "are not currently available."
            ),
            note(
                `Inception: ${data.inception_date}`
                + " | Base currency: USD"
                + ` | Benchmark: ${data.benchmark.name}`
            )
        );

        root.append(panel);
    }

    function renderPerformance() {

        metrics([
            "cumulative_return",
            "benchmark_cumulative_return",
            "cumulative_excess_return",
        ]);

        const history = data.history;

        const dates = history.map(
            row => row.date
        );

        const parent = element(
            "section",
            undefined,
            "public-portfolio-section "
            + "public-performance-chart-card"
        );

        content.append(parent);

        const navigation = element(
            "div",
            undefined,
            "public-chart-tabs"
        );

        navigation.setAttribute(
            "role",
            "group"
        );

        navigation.setAttribute(
            "aria-label",
            "Performance chart selection"
        );

        const chartOptions = [
            {
                value: "indexed",
                label: "Indexed performance"
            },
            {
                value: "relative",
                label: "Relative wealth"
            },
            {
                value: "periodic",
                label: "Periodic returns"
            }
        ];

        for (const option of chartOptions) {

            const button = element(
                "button",
                option.label,
                "public-chart-tab"
            );

            button.type = "button";

            const active = (
                option.value === state.performanceChart
            );

            button.classList.toggle(
                "active",
                active
            );

            button.setAttribute(
                "aria-pressed",
                String(active)
            );

            button.addEventListener(
                "click",
                () => {

                    state.performanceChart = option.value;

                    render();
                }
            );

            navigation.append(button);
        }

        parent.append(navigation);

        const dateAxis = {
            type: "date",
            tickformat: "%d %b %Y",
            hoverformat: "%d %b %Y",
            nticks: 7,
            automargin: true
        };

        if (dates.length <= 10) {

            dateAxis.tickmode = "array";
            dateAxis.tickvals = dates;
        }

                if (state.performanceChart === "indexed") {

            const chartDates = [
                `${data.inception_date}T00:00:00Z`,
                ...dates.map(
                    date => `${date}T23:59:59Z`
                )
            ];

            const portfolioValues = [
                100,
                ...history.map(
                    row => row.indexed_nav
                )
            ];

            const benchmarkValues = [
                100,
                ...history.map(
                    row => row.benchmark_indexed_nav
                )
            ];

            const observationLabels = [
                "Initial reference value",
                ...dates.map(
                    date => `Closing valuation: ${date}`
                )
            ];

            const portfolioTrace = trace(
                "Portfolio",
                chartDates,
                portfolioValues,
                colours.navy
            );

            const benchmarkTrace = trace(
                "Benchmark",
                chartDates,
                benchmarkValues,
                colours.benchmark,
                "dash"
            );

            for (
                const series
                of [portfolioTrace, benchmarkTrace]
            ) {

                series.customdata = observationLabels;

                series.hovertemplate =
                    "%{customdata}<br>"
                    + "%{y:.2f}"
                    + "<extra>%{fullData.name}</extra>";
            }

            const indexedDateAxis = {
                type: "date",
                tickformat: "%d %b %Y",
                hoverformat: "%d %b %Y",
                nticks: 7,
                automargin: true
            };

            if (dates.length <= 10) {

                indexedDateAxis.tickmode = "array";

                indexedDateAxis.tickvals =
                    chartDates.slice(1);

                indexedDateAxis.ticktext =
                    dates.map(date =>
                        new Date(
                            `${date}T00:00:00Z`
                        ).toLocaleDateString(
                            "en-GB",
                            {
                                day: "numeric",
                                month: "short",
                                timeZone: "UTC"
                            }
                        )
                    );
            }

            chart(
                parent,
                [
                    portfolioTrace,
                    benchmarkTrace
                ],
                {
                    xaxis: indexedDateAxis,

                    yaxis: {
                        autorange: true,
                        title: {
                            text: "Indexed wealth",
                            font: {
                                size: 11
                            }
                        },
                        tickformat: ".2f"
                    },

                    shapes: [
                        {
                            type: "line",
                            xref: "paper",
                            x0: 0,
                            x1: 1,
                            yref: "y",
                            y0: 100,
                            y1: 100,
                            layer: "below",
                            line: {
                                color: "#94A3B8",
                                width: 0.8,
                                dash: "dot"
                            }
                        }
                    ]
                }
            );
            
        } else if (
            state.performanceChart === "relative"
        ) {

            chart(
                parent,
                [
                    trace(
                        "Relative wealth return",
                        dates,
                        history.map(
                            row =>
                                row.indexed_nav
                                / row.benchmark_indexed_nav
                                - 1
                        ),
                        colours.green
                    )
                ],
                {
                    showlegend: false,

                    xaxis: dateAxis,

                    yaxis: {
                        tickformat: ".2%",
                        autorange: true,
                        zeroline: true,
                        zerolinecolor: "#B8C3CE"
                    }
                }
            );

        } else if (
            state.performanceChart === "periodic"
        ) {

            const returns = report().period_returns;

            if (!returns.length) {

                parent.append(
                    note(
                        "Insufficient completed "
                        + "return observations."
                    )
                );

                return;
            }

            const periodDates = returns.map(
                row => row.date
            );

            chart(
                parent,
                [
                    {
                        type: "bar",
                        name: "Portfolio",
                        x: periodDates,
                        y: returns.map(
                            row => row.portfolio_return
                        ),
                        marker: {
                            color: colours.navy
                        }
                    },
                    {
                        type: "bar",
                        name: "Benchmark",
                        x: periodDates,
                        y: returns.map(
                            row => row.benchmark_return
                        ),
                        marker: {
                            color: colours.benchmark
                        }
                    }
                ],
                {
                    barmode: "group",
                    bargap: 0.35,

                    xaxis: {
                        type: "date",
                        tickformat: "%d %b %Y",
                        hoverformat: "%d %b %Y",
                        nticks: 7
                    },

                    yaxis: {
                        tickformat: ".2%"
                    }
                }
            );
        }
    }

    function renderRisk() {

        metrics([
            "annualised_return",
            "annualised_volatility",
            "benchmark_annualised_volatility",
            "tracking_error",
            "sharpe_ratio",
            "sortino_ratio",
            "information_ratio",
            "maximum_drawdown",
            "historical_var",
            "historical_expected_shortfall"
        ]);

        let portfolioPeak = 100;
        let benchmarkPeak = 100;

        const portfolioDrawdowns = [];
        const benchmarkDrawdowns = [];

        for (const row of data.history) {

            portfolioPeak = Math.max(
                portfolioPeak,
                row.indexed_nav
            );

            benchmarkPeak = Math.max(
                benchmarkPeak,
                row.benchmark_indexed_nav
            );

            portfolioDrawdowns.push(
                row.indexed_nav
                / portfolioPeak - 1
            );

            benchmarkDrawdowns.push(
                row.benchmark_indexed_nav
                / benchmarkPeak - 1
            );
        }

        const dates = data.history.map(
            row => row.date
        );

        chart(
            section("Historical drawdowns"),
            [
                trace(
                    "Portfolio",
                    dates,
                    portfolioDrawdowns,
                    colours.navy
                ),
                trace(
                    "Benchmark",
                    dates,
                    benchmarkDrawdowns,
                    colours.benchmark,
                    "dash"
                )
            ],
            {
                yaxis: {
                    tickformat: ".1%",
                    autorange: true
                }
            }
        );

        const rolling = (
            report().rolling_risk || {}
        );

        const windows = Object.keys(
            rolling
        ).filter(
            key => rolling[key].length
        );

        const rollingSection = section(
            "Rolling risk analytics"
        );

        if (!windows.length) {

            rollingSection.append(
                note(
                    "Rolling analytics require additional "
                    + "historical observations."
                )
            );

        } else {

            if (
                !windows.includes(
                    state.rollingWindow
                )
            ) {

                state.rollingWindow = windows[0];
            }

            const controls = element(
                "div",
                undefined,
                "public-controls"
            );

            rollingSection.append(controls);

            selectControl(
                controls,
                "Window",
                windows.map(value => ({
                    value,
                    label: `${value} observations`
                })),
                state.rollingWindow,
                value => {
                    state.rollingWindow = value;
                    render();
                }
            );

            const keys = [
                "annualised_volatility",
                "tracking_error",
                "sharpe_ratio",
                "information_ratio",
                "beta",
                "maximum_drawdown"
            ].filter(
                key => rolling[
                    state.rollingWindow
                ].some(
                    row => finite(row[key])
                )
            );

            if (keys.length) {

                if (
                    !keys.includes(
                        state.rollingMetric
                    )
                ) {

                    state.rollingMetric = keys[0];
                }

                selectControl(
                    controls,
                    "Metric",
                    keys.map(value => ({
                        value,
                        label: label(value)
                    })),
                    state.rollingMetric,
                    value => {
                        state.rollingMetric = value;
                        render();
                    }
                );

                const rows = rolling[
                    state.rollingWindow
                ];

                chart(
                    rollingSection,
                    [
                        trace(
                            label(
                                state.rollingMetric
                            ),
                            rows.map(
                                row => row.date
                            ),
                            rows.map(
                                row => row[
                                    state.rollingMetric
                                ]
                            ),
                            colours.navy
                        )
                    ],
                    {
                        yaxis: {
                            tickformat:
                                percentMetrics.has(
                                    state.rollingMetric
                                )
                                ? ".1%"
                                : ".2f",
                            autorange: true
                        }
                    }
                );

            } else {

                rollingSection.append(
                    note(
                        "No available rolling statistics "
                        + "for this window."
                    )
                );
            }
        }

        table(
            section("Risk statistics"),
            ["Metric", "Value"],
            Object.entries(
                report().metrics
            ).map(([key, value]) => [
                label(key),
                metricValue(key, value)
            ])
        );
    }

    function attributionChart(
        title,
        rows
    ) {

        const parent = section(title);

        if (!rows.length) {

            parent.append(
                note("Attribution unavailable.")
            );

            return;
        }

        chart(
            parent,
            [
                {
                    type: "bar",
                    x: rows.map(
                        row =>
                            effectLabels[row.effect]
                            || row.effect
                    ),
                    y: rows.map(
                        row => row.linked_contribution
                    ),
                    marker: {
                        color: rows.map(
                            row =>
                                row.linked_contribution >= 0
                                    ? colours.teal
                                    : colours.red
                        )
                    }
                }
            ],
            {
                showlegend: false,
                yaxis: {
                    tickformat: ".2%"
                }
            }
        );

        table(
            parent,
            ["Effect", "Linked contribution"],
            rows.map(row => [
                effectLabels[row.effect]
                    || row.effect,
                percentagePoints(
                    row.linked_contribution
                )
            ])
        );
    }

    function renderAttribution() {

        metrics([
            "cumulative_return",
            "benchmark_cumulative_return",
            "cumulative_excess_return"
        ]);

        attributionChart(
            "Absolute performance attribution",
            data.attribution.summary
        );

        attributionChart(
            "Benchmark-relative attribution",
            data.attribution.relative_summary
        );

        content.append(
            note(
                "Contributions are expressed in "
                + "percentage points. Transaction "
                + "cost impact is included in "
                + "model portfolio performance."
            )
        );
    }

    function renderFactors() {

        const factors = report().factors;

        const parent = section(
            "Factor exposure analysis"
        );

        if (!factors) {

            parent.append(
                note("Factor analysis unavailable.")
            );

            return;
        }

        const observations = (
            factors.sample?.observations
        );

        parent.append(
            note(
                `Observations: ${observations ?? "N/A"}`
                + " | Required: "
                + (
                    factors.required_observations
                    ?? "N/A"
                )
            )
        );

        const models = Object.keys(
            factors.models || {}
        );

        if (!models.length) {

            parent.append(
                note(
                    "Insufficient observations for "
                    + "factor estimation."
                )
            );

            return;
        }

        if (
            !models.includes(
                state.factorModel
            )
        ) {

            state.factorModel = (
                models.includes(
                    factors.default_model
                )
                    ? factors.default_model
                    : models[0]
            );
        }

        const controls = element(
            "div",
            undefined,
            "public-controls"
        );

        parent.append(controls);

        selectControl(
            controls,
            "Factor model",
            models.map(value => ({
                value,
                label: value
            })),
            state.factorModel,
            value => {
                state.factorModel = value;
                render();
            }
        );

        selectControl(
            controls,
            "Subject",
            [
                {
                    value: "portfolio",
                    label: "Portfolio"
                },
                {
                    value: "benchmark",
                    label: "Benchmark"
                }
            ],
            state.factorSubject,
            value => {
                state.factorSubject = value;
                render();
            }
        );

        const assessment = (
            factors.models[state.factorModel]
            [state.factorSubject]
        );

        if (
            !assessment
            || assessment.status !== "available"
        ) {

            parent.append(
                note(
                    "Estimation unavailable for "
                    + "the selected model and sample."
                )
            );

            return;
        }

        const coefficients = (
            assessment.coefficients || []
        );

        const exposures = coefficients.filter(
            row => row.factor !== "ALPHA"
        );

        chart(
            parent,
            [
                {
                    type: "bar",
                    x: exposures.map(
                        row => effectLabels[row.factor]
                            || row.factor
                    ),
                    y: exposures.map(
                        row => row.coefficient
                    ),
                    error_y: {
                        type: "data",
                        symmetric: false,
                        array: exposures.map(
                            row =>
                                finite(row.ci_upper)
                                    ? Math.max(
                                        0,
                                        row.ci_upper
                                        - row.coefficient
                                    )
                                    : null
                        ),
                        arrayminus: exposures.map(
                            row =>
                                finite(row.ci_lower)
                                    ? Math.max(
                                        0,
                                        row.coefficient
                                        - row.ci_lower
                                    )
                                    : null
                        )
                    },
                    marker: {
                        color: colours.navy
                    }
                }
            ],
            {
                showlegend: false,
                yaxis: {
                    title: "Factor loading"
                }
            }
        );

        table(
            parent,
            [
                "Factor",
                "Coefficient",
                "HAC standard error",
                "HAC t-statistic",
                "p-value"
            ],
            coefficients.map(row => [
                effectLabels[row.factor]
                    || row.factor,
                number(row.coefficient, 4),
                number(row.hac_standard_error, 4),
                number(row.hac_t_statistic, 3),
                number(row.hac_p_value, 4)
            ])
        );

        table(
            section("Regression statistics"),
            ["Metric", "Value"],
            Object.entries(
                assessment.metrics || {}
            ).map(([key, value]) => [
                label(key),
                number(value, 4)
            ])
        );

        if (
            assessment.factor_attribution
            && assessment.factor_attribution.summary
        ) {

            attributionChart(
                "Retrospective factor attribution",
                assessment.factor_attribution.summary
            );
        }
    }

    function renderHoldings() {

        const composition = data.composition;

        const grid = element(
            "div",
            undefined,
            "public-metric-grid"
        );

        for (
            const [title, value]
            of [
                [
                    "Equity allocation",
                    percent(composition.equity_weight)
                ],
                [
                    "Cash allocation",
                    percent(composition.cash_weight)
                ],
                [
                    "Dividend receivables",
                    percent(composition.receivables_weight)
                ],
                [
                    "Holdings",
                    String(composition.holdings_count)
                ]
            ]
        ) {

            const card = element(
                "div",
                undefined,
                "public-metric-card"
            );

            card.append(
                element(
                    "div",
                    title,
                    "public-metric-label"
                ),
                element(
                    "div",
                    value,
                    "public-metric-value"
                )
            );

            grid.append(card);
        }

        content.append(grid);

        const holdings = composition.holdings;

        const labels = holdings.map(
            row => row.ticker
        );

        const weights = holdings.map(
            row => row.weight
        );

        if (composition.cash_weight > 0) {

            labels.push("Cash");
            weights.push(composition.cash_weight);
        }

        if (
            composition.receivables_weight > 0
        ) {

            labels.push("Dividend receivables");

            weights.push(
                composition.receivables_weight
            );
        }

        chart(
            section("Portfolio allocation"),
            [
                {
                    type: "pie",
                    hole: 0.55,
                    labels,
                    values: weights,
                    textinfo: "label+percent",
                    sort: false,
                    marker: {
                        colors: [
                            colours.navy,
                            colours.teal,
                            colours.light,
                            colours.gold,
                            colours.grey
                        ]
                    }
                }
            ],
            {
                hovermode: "closest",
                legend: {
                    orientation: "h"
                }
            }
        );

        const parent = section(
            "Portfolio holdings"
        );

        if (!holdings.length) {

            parent.append(
                note(
                    "No securities held on "
                    + "the valuation date."
                )
            );

            return;
        }

        table(
            parent,
            [
                "Ticker",
                "Security",
                "Weight",
                "Date added",
                "Entry price",
                "Since addition",
                "Daily move",
                "Price date"
            ],
            holdings.map(row => {

                const observation =
                    marketObservation(row);

                return [
                    row.ticker,

                    row.name,

                    percent(row.weight),

                    row.addition_date,

                    finite(row.entry_price)
                        ? `${number(row.entry_price)} `
                            + row.entry_price_currency
                        : "N/A",

                    percent(
                        row.price_return_since_addition
                    ),

                    dailyChange(
                        observation.daily_change_pct
                    ),

                    marketObservationDate(
                        observation
                    )
                ];
            })
        );

        parent.append(
            note(
                "Portfolio weights reflect the "
                + "verified accounting valuation. "
                + "Instrument price movements are "
                + "separately timestamped and are not "
                + "intraday portfolio returns."
            )
        );
    }

    function renderWatchlist() {

        const parent = section(
            "Investment watchlist"
        );

        const items = data.watchlist.items;

        if (!items.length) {

            parent.append(
                note(
                    "No public watchlist candidates "
                    + "have been published."
                )
            );

            return;
        }

        table(
            parent,
            [
                "Ticker",
                "Security",
                "Currency",
                "Date added",
                "Daily move",
                "Price date",
                "Status"
            ],
            items.map(row => {

                const observation =
                    marketObservation(row);

                return [
                    row.ticker,
                    row.name,
                    row.currency,
                    row.date_added,

                    dailyChange(
                        observation.daily_change_pct
                    ),

                    marketObservationDate(
                        observation
                    ),

                    row.status.replaceAll("_", " ")
                ];
            })
        );

        parent.append(
            note(
                "Price movements reflect the latest "
                + "available market observations and "
                + "may precede the current date."
            )
        );
    }

    function render() {

        if (window.Plotly) {

            content.querySelectorAll(
                ".js-plotly-plot"
            ).forEach(
                node => Plotly.purge(node)
            );
        }

        content.replaceChildren();

        for (
            const button
            of tabBar.querySelectorAll("button")
        ) {

            const active = (
                button.textContent === state.tab
            );

            button.classList.toggle(
                "active",
                active
            );

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        }

        const controls = element(
            "div",
            undefined,
            "public-controls"
        );

        if (
            [
                "Performance",
                "Risk",
                "Factors"
            ].includes(state.tab)
        ) {

            content.append(controls);

            selectControl(
                controls,
                "Reporting frequency",
                Object.keys(data.reports).map(
                    value => ({
                        value,
                        label:
                            value[0].toUpperCase()
                            + value.slice(1)
                    })
                ),
                state.frequency,
                value => {
                    state.frequency = value;
                    state.rollingWindow = null;
                    render();
                }
            );

            controls.append(
                note(
                    `${report().statistical_observations ?? 0}`
                    + " statistical observations"
                )
            );
        }

        const renderers = {
            Performance: renderPerformance,
            Risk: renderRisk,
            Attribution: renderAttribution,
            Factors: renderFactors,
            Holdings: renderHoldings,
            Watchlist: renderWatchlist
        };

        renderers[state.tab]();
    }

    try {

        [data, marketObservations] = await Promise.all([
            P.load(),
            P.loadMarketObservations()
        ]);

        if (
            data.data_mode === "unavailable"
        ) {

            showUnavailable();
            return;
        }

        if (
            !data.reports[state.frequency]
        ) {

            state.frequency = Object.keys(
                data.reports
            )[0];
        }

        root.replaceChildren();

        const header = element(
            "div",
            undefined,
            "public-dashboard-header"
        );

        header.append(
            element(
                "div",
                `Valuation: ${data.valuation_date}`
                + ` | Inception: ${data.inception_date}`
                + ` | ${data.base_currency}`
                + " | SPY total-return benchmark",
                "public-dashboard-meta"
            )
        );

        tabBar = element(
            "nav",
            undefined,
            "public-dashboard-tabs"
        );

        tabBar.setAttribute(
            "aria-label",
            "Portfolio analytics workspaces"
        );

        for (const tab of tabs) {

            const button = element(
                "button",
                tab,
                "public-tab"
            );

            button.type = "button";

            button.addEventListener(
                "click",
                () => {
                    state.tab = tab;
                    render();
                }
            );

            tabBar.append(button);
        }

        content = element(
            "div",
            undefined,
            "public-dashboard-content"
        );

        root.append(
            header,
            tabBar,
            content
        );

        render();

    } catch (error) {

        console.error(
            "Public portfolio initialisation failed:",
            error
        );

        root.replaceChildren(
            element(
                "div",
                "Verified portfolio data "
                + "are temporarily unavailable.",
                "public-portfolio-state"
            )
        );
    }
}

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initialisePortfolioDashboard,
        { once: true }
    );

} else {

    initialisePortfolioDashboard();
}