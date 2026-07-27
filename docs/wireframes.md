# Wireframes (text form)

## Desktop (≥1024px) — persistent left sidebar

```
┌──────────┬─────────────────────────────────────────────────────────┐
│  LOGO    │  Topbar: page title · date · "data as of" · user menu   │
│          ├─────────────────────────────────────────────────────────┤
│ Home     │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐    │
│ Goal     │  │ Goal      │ │ Portfolio │ │ This mo. │ │ Risk     │    │
│ Portfolio│  │ progress  │ │ value     │ │ contrib. │ │ level    │    │
│ Screener │  │ 62%       │ │ €18,420   │ │ €650     │ │ Moderate │    │
│ Research │  └──────────┘ └──────────┘ └──────────┘ └──────────┘    │
│ Institut.│  ┌─────────────────────────────┐ ┌───────────────────┐  │
│ News     │  │ Projection chart             │ │ Upcoming earnings │  │
│ Watchlist│  │ (contributions vs growth)    │ │ Watchlist alerts  │  │
│ AI Assist│  │                               │ │ Tasks to review   │  │
│ Risk     │  └─────────────────────────────┘ └───────────────────┘  │
│ Tax      │                                                         │
│ Settings │                                                         │
└──────────┴─────────────────────────────────────────────────────────┘
```

## Mobile (<768px) — top app bar + bottom tab bar + "more" drawer

```
┌───────────────────────────────┐
│ ☰   Dashboard          👤     │  ← top app bar
├───────────────────────────────┤
│ Goal progress card             │
│ Portfolio value card           │
│ Projection chart (stacked)     │
│ Upcoming / alerts list         │
├───────────────────────────────┤
│ [Home][Goal][Portfolio][More]  │  ← bottom tab bar, "More" opens drawer
└───────────────────────────────┘
```

## Goal Dashboard (Page 1)

```
Inputs card (collapsible on mobile)
  current savings | current portfolio | monthly contribution
  one-off deposits | target amount | target date
  expected return | cash rate | inflation | fees | taxes

Results row: progress % | remaining € | months remaining |
             required monthly contribution | projected final value

Scenario cards: Conservative / Base / Optimistic (each shows assumptions)

Chart: stacked area — personal contributions vs investment growth, monthly, 36mo

Return-sensitivity table: Negative / Zero / Moderate / Strong → projected value, vs target

Banner: "3 years is short for equities — value could be below your starting point at the target date."
```

## Portfolio Tracker (Page 2)

```
Toolbar: [+ Add holding] [Import CSV] [Add cash]

Summary row: value | invested | unrealised G/L | realised G/L | dividends | total return | annualised

Holdings table (sortable, compact): ticker | name | qty | avg cost | price | value | G/L | weight %

Tabs: Allocation (company/sector/country/currency/asset type — donut charts)
      Benchmark (vs S&P500/MSCI World/Nasdaq100/STOXX600 line chart)
      Risk warnings (list of triggered checks with explanation)
```

## Watchlist & Journal (Page 7)

```
Watchlist selector tabs (multiple lists) → table: ticker | reason | buy range |
  current valuation | conviction | next earnings | review date | status

Journal: chronological entries — date | decision chip (buy/hold/reduce/sell/avoid) |
  reasoning | evidence | risks | expected outcome | invalidation conditions
  [New entry] requires thesis + risks before conviction can be set to "Strong"
```

## Risk & Goal Protection (Page 9, lite)

```
Limits form: min cash reserve | max equity % | max position % | max sector % |
  max speculative % | risk-reduction start date

Stress test grid: scenario (-10%/-20%/-35%/one holding -50%/recession proxy/
  FX ±10%/pause 3-6mo) → resulting portfolio value → still hits €40k–€50k? (yes/no/margin)
```
