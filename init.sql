-- Albion Economic Engine — PostgreSQL Schema
-- Production-grade schema with partitioning and indexes

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ─────────────────────────────────────────────
-- ENUMERATIONS
-- ─────────────────────────────────────────────

CREATE TYPE zone_type        AS ENUM ('blue', 'yellow', 'red', 'black', 'roads');
CREATE TYPE pvp_tolerance    AS ENUM ('blue_yellow', 'red_allowed', 'black_capable');
CREATE TYPE playstyle        AS ENUM ('flipper', 'crafter', 'transporter', 'hybrid');
CREATE TYPE item_category    AS ENUM ('resource', 'refined', 'weapon', 'armor', 'food', 'potion', 'mount', 'other');
CREATE TYPE patch_tag        AS ENUM ('buffed', 'nerfed', 'drop_rate_change', 'crafting_change', 'price_change', 'neutral');
CREATE TYPE prediction_dir   AS ENUM ('bullish', 'bearish', 'neutral');

-- ─────────────────────────────────────────────
-- USER PROFILES
-- ─────────────────────────────────────────────

CREATE TABLE user_profiles (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_token    TEXT NOT NULL UNIQUE,
    available_silver BIGINT NOT NULL DEFAULT 0,
    gear_tier        SMALLINT NOT NULL DEFAULT 4 CHECK (gear_tier BETWEEN 1 AND 8),
    mount_tier       SMALLINT NOT NULL DEFAULT 4 CHECK (mount_tier BETWEEN 1 AND 8),
    carry_weight     INTEGER NOT NULL DEFAULT 27000,
    pvp_tolerance    pvp_tolerance NOT NULL DEFAULT 'blue_yellow',
    home_city        TEXT NOT NULL DEFAULT 'Caerleon',
    playstyle        playstyle NOT NULL DEFAULT 'hybrid',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_profiles_session ON user_profiles(session_token);

-- ─────────────────────────────────────────────
-- ITEM CATALOG
-- ─────────────────────────────────────────────

CREATE TABLE items (
    id              SERIAL PRIMARY KEY,
    albion_id       TEXT NOT NULL UNIQUE,   -- e.g. T4_PLANKS
    name            TEXT NOT NULL,
    tier            SMALLINT NOT NULL DEFAULT 4,
    enchant_level   SMALLINT NOT NULL DEFAULT 0,
    category        item_category NOT NULL DEFAULT 'resource',
    subcategory     TEXT,
    weight          NUMERIC(10,2) NOT NULL DEFAULT 0,
    stackable       BOOLEAN NOT NULL DEFAULT TRUE,
    wiki_url        TEXT,
    icon_url        TEXT,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_items_albion_id ON items(albion_id);
CREATE INDEX idx_items_category  ON items(category);
CREATE INDEX idx_items_tier      ON items(tier);
CREATE INDEX idx_items_name_trgm ON items USING gin(name gin_trgm_ops);

-- ─────────────────────────────────────────────
-- CRAFTING RECIPES
-- ─────────────────────────────────────────────

CREATE TABLE crafting_recipes (
    id              SERIAL PRIMARY KEY,
    output_item_id  INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    output_qty      INTEGER NOT NULL DEFAULT 1,
    silver_cost     BIGINT NOT NULL DEFAULT 0,          -- crafting station fee
    focus_cost      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crafting_ingredients (
    id              SERIAL PRIMARY KEY,
    recipe_id       INTEGER NOT NULL REFERENCES crafting_recipes(id) ON DELETE CASCADE,
    ingredient_id   INTEGER NOT NULL REFERENCES items(id),
    quantity        INTEGER NOT NULL DEFAULT 1,
    is_returnable   BOOLEAN NOT NULL DEFAULT TRUE       -- subject to city return bonus
);

CREATE TABLE city_crafting_bonuses (
    id              SERIAL PRIMARY KEY,
    city            TEXT NOT NULL,
    subcategory     TEXT NOT NULL,
    return_rate     NUMERIC(5,4) NOT NULL DEFAULT 0.30, -- 30% resource return
    UNIQUE(city, subcategory)
);

INSERT INTO city_crafting_bonuses (city, subcategory, return_rate) VALUES
('Fort Sterling',  'hide',         0.30),
('Fort Sterling',  'leather',      0.30),
('Fort Sterling',  'leather_armor',0.30),
('Lymhurst',       'fiber',        0.30),
('Lymhurst',       'cloth',        0.30),
('Lymhurst',       'cloth_armor',  0.30),
('Bridgewatch',    'stone',        0.30),
('Bridgewatch',    'rock',         0.30),
('Martlock',       'wood',         0.30),
('Martlock',       'planks',       0.30),
('Martlock',       'offhand',      0.30),
('Thetford',       'ore',          0.30),
('Thetford',       'metal_bar',    0.30),
('Thetford',       'plate_armor',  0.30),
('Caerleon',       'any',          0.00);

-- ─────────────────────────────────────────────
-- MARKET PRICES  (partitioned by city)
-- ─────────────────────────────────────────────

CREATE TABLE market_prices (
    id              BIGSERIAL,
    item_id         INTEGER NOT NULL REFERENCES items(id),
    city            TEXT NOT NULL,
    quality         SMALLINT NOT NULL DEFAULT 1,
    sell_price_min  BIGINT NOT NULL DEFAULT 0,
    sell_price_max  BIGINT NOT NULL DEFAULT 0,
    buy_price_min   BIGINT NOT NULL DEFAULT 0,
    buy_price_max   BIGINT NOT NULL DEFAULT 0,
    sell_volume     INTEGER NOT NULL DEFAULT 0,
    buy_volume      INTEGER NOT NULL DEFAULT 0,
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, timestamp)
) PARTITION BY RANGE (timestamp);

CREATE TABLE market_prices_current PARTITION OF market_prices
    FOR VALUES FROM ('2024-01-01') TO ('2026-12-31');

CREATE TABLE market_prices_archive PARTITION OF market_prices
    FOR VALUES FROM ('2020-01-01') TO ('2024-01-01');

CREATE INDEX idx_mp_item_city_ts   ON market_prices(item_id, city, timestamp DESC);
CREATE INDEX idx_mp_city_ts        ON market_prices(city, timestamp DESC);
CREATE INDEX idx_mp_timestamp      ON market_prices(timestamp DESC);

-- ─────────────────────────────────────────────
-- PRICE HISTORY  (aggregated OHLCV per hour)
-- ─────────────────────────────────────────────

CREATE TABLE price_history (
    id              BIGSERIAL PRIMARY KEY,
    item_id         INTEGER NOT NULL REFERENCES items(id),
    city            TEXT NOT NULL,
    quality         SMALLINT NOT NULL DEFAULT 1,
    hour_bucket     TIMESTAMPTZ NOT NULL,   -- truncated to hour
    open_price      BIGINT NOT NULL,
    high_price      BIGINT NOT NULL,
    low_price       BIGINT NOT NULL,
    close_price     BIGINT NOT NULL,
    avg_price       BIGINT NOT NULL,
    item_count      INTEGER NOT NULL DEFAULT 0,
    UNIQUE (item_id, city, quality, hour_bucket)
);

CREATE INDEX idx_ph_item_city_bucket ON price_history(item_id, city, hour_bucket DESC);

-- ─────────────────────────────────────────────
-- TRADE ROUTES
-- ─────────────────────────────────────────────

CREATE TABLE trade_routes (
    id                  SERIAL PRIMARY KEY,
    origin_city         TEXT NOT NULL,
    dest_city           TEXT NOT NULL,
    zone_type           zone_type NOT NULL DEFAULT 'yellow',
    base_travel_mins    INTEGER NOT NULL DEFAULT 15,
    chokepoint_count    INTEGER NOT NULL DEFAULT 0,
    is_road_of_avalon   BOOLEAN NOT NULL DEFAULT FALSE,
    distance_km         NUMERIC(6,2) NOT NULL DEFAULT 0,
    UNIQUE (origin_city, dest_city)
);

INSERT INTO trade_routes (origin_city, dest_city, zone_type, base_travel_mins, chokepoint_count) VALUES
('Martlock',     'Fort Sterling',  'yellow', 12, 1),
('Fort Sterling','Martlock',       'yellow', 12, 1),
('Fort Sterling','Bridgewatch',    'yellow', 15, 2),
('Bridgewatch',  'Fort Sterling',  'yellow', 15, 2),
('Bridgewatch',  'Thetford',       'yellow', 12, 1),
('Thetford',     'Bridgewatch',    'yellow', 12, 1),
('Thetford',     'Lymhurst',       'yellow', 12, 1),
('Lymhurst',     'Thetford',       'yellow', 12, 1),
('Lymhurst',     'Martlock',       'yellow', 15, 2),
('Martlock',     'Lymhurst',       'yellow', 15, 2),
('Caerleon',     'Martlock',       'red',    20, 4),
('Caerleon',     'Fort Sterling',  'red',    20, 4),
('Caerleon',     'Bridgewatch',    'red',    20, 4),
('Caerleon',     'Thetford',       'red',    20, 4),
('Caerleon',     'Lymhurst',       'red',    20, 4),
('Martlock',     'Caerleon',       'red',    20, 4),
('Fort Sterling','Caerleon',       'red',    20, 4),
('Bridgewatch',  'Caerleon',       'red',    20, 4),
('Thetford',     'Caerleon',       'red',    20, 4),
('Lymhurst',     'Caerleon',       'red',    20, 4),
('Brecilien',    'Caerleon',       'roads',  25, 3),
('Caerleon',     'Brecilien',      'roads',  25, 3);

-- ─────────────────────────────────────────────
-- ROUTE RISK SCORES  (computed, cached)
-- ─────────────────────────────────────────────

CREATE TABLE route_risk_scores (
    id                          SERIAL PRIMARY KEY,
    route_id                    INTEGER NOT NULL REFERENCES trade_routes(id),
    zone_risk_weight            NUMERIC(5,4) NOT NULL DEFAULT 0,
    chokepoint_density          NUMERIC(5,4) NOT NULL DEFAULT 0,
    kill_activity_score         NUMERIC(5,4) NOT NULL DEFAULT 0,
    reddit_sentiment_score      NUMERIC(5,4) NOT NULL DEFAULT 0,
    base_risk                   NUMERIC(5,4) NOT NULL DEFAULT 0,
    adjusted_risk               NUMERIC(5,4) NOT NULL DEFAULT 0,
    time_of_day_factor          NUMERIC(5,4) NOT NULL DEFAULT 1,
    mount_escape_factor         NUMERIC(5,4) NOT NULL DEFAULT 0,
    liquidity_factor            NUMERIC(5,4) NOT NULL DEFAULT 1,
    computed_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until                 TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '15 minutes'
);

CREATE INDEX idx_rrs_route_computed ON route_risk_scores(route_id, computed_at DESC);

-- ─────────────────────────────────────────────
-- KILL EVENTS  (gank activity from killboard)
-- ─────────────────────────────────────────────

CREATE TABLE kill_events (
    id              BIGSERIAL PRIMARY KEY,
    killboard_id    TEXT NOT NULL UNIQUE,
    zone_name       TEXT NOT NULL,
    zone_type       zone_type NOT NULL DEFAULT 'red',
    victim_tier     SMALLINT,
    cargo_value     BIGINT NOT NULL DEFAULT 0,
    attacker_count  SMALLINT NOT NULL DEFAULT 1,
    event_time      TIMESTAMPTZ NOT NULL,
    coords_x        NUMERIC(8,4),
    coords_y        NUMERIC(8,4),
    raw_data        JSONB
);

CREATE INDEX idx_kill_zone_time   ON kill_events(zone_name, event_time DESC);
CREATE INDEX idx_kill_event_time  ON kill_events(event_time DESC);
CREATE INDEX idx_kill_coords      ON kill_events(coords_x, coords_y);

-- ─────────────────────────────────────────────
-- REDDIT SENTIMENT
-- ─────────────────────────────────────────────

CREATE TABLE reddit_posts (
    id              SERIAL PRIMARY KEY,
    reddit_id       TEXT NOT NULL UNIQUE,
    subreddit       TEXT NOT NULL DEFAULT 'albiononline',
    title           TEXT NOT NULL,
    body            TEXT,
    score           INTEGER NOT NULL DEFAULT 0,
    num_comments    INTEGER NOT NULL DEFAULT 0,
    created_utc     TIMESTAMPTZ NOT NULL,
    fetched_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sentiment_score NUMERIC(5,4),          -- -1 (very negative) to +1 (very positive)
    gank_mentions   INTEGER NOT NULL DEFAULT 0,
    zone_mentions   TEXT[],
    item_mentions   TEXT[],
    raw_data        JSONB
);

CREATE INDEX idx_reddit_created   ON reddit_posts(created_utc DESC);
CREATE INDEX idx_reddit_sentiment ON reddit_posts(sentiment_score);

CREATE TABLE sentiment_aggregates (
    id              SERIAL PRIMARY KEY,
    zone_name       TEXT,                  -- NULL = global
    item_albion_id  TEXT,                  -- NULL = global
    hour_bucket     TIMESTAMPTZ NOT NULL,
    avg_sentiment   NUMERIC(5,4) NOT NULL DEFAULT 0,
    post_count      INTEGER NOT NULL DEFAULT 0,
    gank_score      NUMERIC(5,4) NOT NULL DEFAULT 0,
    UNIQUE (zone_name, item_albion_id, hour_bucket)
);

-- ─────────────────────────────────────────────
-- PATCH NOTES
-- ─────────────────────────────────────────────

CREATE TABLE patch_notes (
    id              SERIAL PRIMARY KEY,
    patch_version   TEXT NOT NULL,
    published_at    TIMESTAMPTZ NOT NULL,
    fetched_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    raw_text        TEXT NOT NULL,
    parsed          BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE patch_item_impacts (
    id              SERIAL PRIMARY KEY,
    patch_id        INTEGER NOT NULL REFERENCES patch_notes(id) ON DELETE CASCADE,
    item_id         INTEGER REFERENCES items(id),
    item_albion_id  TEXT,
    tag             patch_tag NOT NULL,
    description     TEXT NOT NULL,
    impact_weight   NUMERIC(5,4) NOT NULL DEFAULT 1.0,   -- multiplier for forecast
    confidence      NUMERIC(5,4) NOT NULL DEFAULT 0.7
);

CREATE INDEX idx_pii_item    ON patch_item_impacts(item_id);
CREATE INDEX idx_pii_patch   ON patch_item_impacts(patch_id);

-- ─────────────────────────────────────────────
-- MARKET OPPORTUNITY CACHE
-- ─────────────────────────────────────────────

CREATE TABLE market_opportunities (
    id                  SERIAL PRIMARY KEY,
    item_id             INTEGER NOT NULL REFERENCES items(id),
    origin_city         TEXT NOT NULL,
    dest_city           TEXT NOT NULL,
    route_id            INTEGER REFERENCES trade_routes(id),
    strategy            TEXT NOT NULL,          -- 'flip', 'transport', 'craft'
    buy_price           BIGINT NOT NULL,
    sell_price          BIGINT NOT NULL,
    raw_profit          BIGINT NOT NULL,
    crafting_cost       BIGINT,
    spread_pct          NUMERIC(7,4) NOT NULL DEFAULT 0,
    volume_velocity     NUMERIC(10,2) NOT NULL DEFAULT 0,
    liquidity_score     NUMERIC(5,4) NOT NULL DEFAULT 0,
    risk_adj_roi        NUMERIC(7,4) NOT NULL DEFAULT 0,
    route_score         NUMERIC(12,4) NOT NULL DEFAULT 0,
    required_capital    BIGINT NOT NULL DEFAULT 0,
    suggested_quantity  INTEGER NOT NULL DEFAULT 1,
    turnover_hours      NUMERIC(6,2) NOT NULL DEFAULT 24,
    scaling_limit_silver BIGINT NOT NULL DEFAULT 0,
    exit_trigger        TEXT,
    computed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until         TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '10 minutes'
);

CREATE INDEX idx_mo_route_score  ON market_opportunities(route_score DESC);
CREATE INDEX idx_mo_computed     ON market_opportunities(computed_at DESC);
CREATE INDEX idx_mo_item         ON market_opportunities(item_id);

-- ─────────────────────────────────────────────
-- PREDICTION OUTPUTS
-- ─────────────────────────────────────────────

CREATE TABLE price_predictions (
    id              SERIAL PRIMARY KEY,
    item_id         INTEGER NOT NULL REFERENCES items(id),
    city            TEXT NOT NULL,
    predicted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    horizon_days    SMALLINT NOT NULL,           -- 7 or 30
    predicted_price BIGINT NOT NULL,
    current_price   BIGINT NOT NULL,
    direction       prediction_dir NOT NULL,
    confidence_pct  NUMERIC(5,2) NOT NULL DEFAULT 50,
    exit_timing     TEXT,
    ma7             BIGINT,
    ma30            BIGINT,
    volume_momentum NUMERIC(8,4),
    patch_weight    NUMERIC(5,4) NOT NULL DEFAULT 1.0,
    sentiment_mult  NUMERIC(5,4) NOT NULL DEFAULT 1.0,
    liquidity_score NUMERIC(5,4) NOT NULL DEFAULT 1.0,
    UNIQUE (item_id, city, predicted_at, horizon_days)
);

CREATE INDEX idx_pp_item_city    ON price_predictions(item_id, city, predicted_at DESC);

-- ─────────────────────────────────────────────
-- COMPOUNDING SIMULATION RESULTS
-- ─────────────────────────────────────────────

CREATE TABLE growth_simulations (
    id                  SERIAL PRIMARY KEY,
    session_token       TEXT NOT NULL,
    initial_capital     BIGINT NOT NULL,
    strategy_mix        JSONB NOT NULL,          -- {flip:%, craft:%, transport:%}
    simulation_days     SMALLINT NOT NULL DEFAULT 90,
    daily_roi_pct       NUMERIC(6,4) NOT NULL,
    loss_probability    NUMERIC(5,4) NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE growth_simulation_days (
    id              BIGSERIAL PRIMARY KEY,
    simulation_id   INTEGER NOT NULL REFERENCES growth_simulations(id) ON DELETE CASCADE,
    day_number      SMALLINT NOT NULL,
    capital         BIGINT NOT NULL,
    cumulative_roi  NUMERIC(8,4) NOT NULL,
    stage           TEXT NOT NULL,              -- starter/mid/endgame
    strategy        TEXT NOT NULL,
    notes           TEXT
);

CREATE INDEX idx_gsd_sim_day ON growth_simulation_days(simulation_id, day_number);

-- ─────────────────────────────────────────────
-- SYSTEM CONFIG / TASK LOG
-- ─────────────────────────────────────────────

CREATE TABLE data_sync_log (
    id          SERIAL PRIMARY KEY,
    task_name   TEXT NOT NULL,
    started_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ,
    records_processed INTEGER,
    status      TEXT NOT NULL DEFAULT 'running',
    error_msg   TEXT
);

-- ─────────────────────────────────────────────
-- SEED: ZONE RISK WEIGHTS
-- ─────────────────────────────────────────────

CREATE TABLE zone_risk_weights (
    zone_type   zone_type PRIMARY KEY,
    base_risk   NUMERIC(5,4) NOT NULL,
    description TEXT
);

INSERT INTO zone_risk_weights (zone_type, base_risk, description) VALUES
('blue',   0.00, 'Safe zone, no PvP'),
('yellow', 0.15, 'Semi-safe, flagging required'),
('red',    0.45, 'PvP enabled, non-consensual'),
('black',  0.80, 'Full loot, extreme risk'),
('roads',  0.35, 'Roads of Avalon, variable risk');
