// ─── User Profile ───────────────────────────────────────────
export type PvpTolerance = "blue_yellow" | "red_allowed" | "black_capable";
export type Playstyle    = "flipper" | "crafter" | "transporter" | "hybrid";

export interface UserProfile {
  id:               string;
  session_token:    string;
  available_silver: number;
  gear_tier:        number;
  mount_tier:       number;
  carry_weight:     number;
  pvp_tolerance:    PvpTolerance;
  home_city:        string;
  playstyle:        Playstyle;
  created_at:       string;
  updated_at:       string;
}

export interface UserProfileCreate {
  available_silver: number;
  gear_tier:        number;
  mount_tier:       number;
  carry_weight:     number;
  pvp_tolerance:    PvpTolerance;
  home_city:        string;
  playstyle:        Playstyle;
}

// ─── Routes ─────────────────────────────────────────────────
export interface RouteOpportunity {
  origin:          string;
  dest:            string;
  zone_type:       string;
  risk_label:      "LOW" | "MEDIUM" | "HIGH" | "EXTREME";
  base_risk:       number;
  adjusted_risk:   number;
  expected_loss:   number;
  risk_adj_profit: number;
  route_score:     number;
  travel_mins:     number;
  kill_activity:   number;
  gank_sentiment:  number;
  mount_escape:    number;
  tod_factor:      number;
}

export interface RouteResponse {
  profile_city: string;
  pvp_filter:   PvpTolerance;
  count:        number;
  routes:       RouteOpportunity[];
}

// ─── Market ──────────────────────────────────────────────────
export interface MarketOpportunity {
  albion_id:           string;
  item_name:           string;
  buy_city:            string;
  sell_city:           string;
  buy_price:           number;
  sell_price:          number;
  raw_profit:          number;
  spread_pct:          number;
  volume_velocity:     number;
  liquidity_score:     number;
  required_capital:    number;
  suggested_quantity:  number;
  turnover_hours:      number;
  scaling_limit:       number;
  exit_trigger:        string;
  strategy:            string;
}

export interface PriceForecast {
  horizon_days:    number;
  predicted_price: number;
  current_price:   number;
  direction:       "bullish" | "bearish" | "neutral";
  confidence_pct:  number;
  exit_timing:     string;
  ma7:             number | null;
  ma30:            number | null;
  volume_momentum: number;
  patch_weight:    number;
  sentiment_mult:  number;
  liquidity_score: number;
}

export interface ItemPrediction {
  item_id:   string;
  city:      string;
  forecasts: PriceForecast[];
}

// ─── Crafting ────────────────────────────────────────────────
export interface CraftingOpportunity {
  item_id:       string;
  craft_city:    string;
  return_rate:   number;
  effective_cost: number;
  sell_price:    number;
  profit:        number;
  roi_pct:       number;
}

export interface IngredientNode {
  albion_id:   string;
  quantity:    number;
  returnable:  boolean;
  unit_price:  number;
  total_cost:  number;
  subtree:     IngredientTreeNode;
}

export interface IngredientTreeNode {
  albion_id:     string;
  is_leaf:       boolean;
  output_qty?:   number;
  silver_cost?:  number;
  subcategory?:  string;
  craft_city?:   string;
  effective_cost?: number;
  market_price?: number;
  ingredients?:  IngredientNode[];
}

// ─── Simulation ──────────────────────────────────────────────
export interface StrategyMix {
  flip:      number;
  craft:     number;
  transport: number;
}

export interface SimulationRequest {
  initial_capital:  number;
  simulation_days:  number;
  daily_roi_pct:    number;
  loss_probability: number;
  strategy_mix:     StrategyMix;
}

export interface DayResult {
  day:            number;
  capital:        number;
  cumulative_roi: number;
  stage:          string;
  strategy:       string;
  notes:          string | null;
}

export interface SimulationResult {
  simulation_id:        number;
  initial_capital:      number;
  final_capital:        number;
  simulation_days:      number;
  total_roi_pct:        number;
  compounding_eff_pct:  number;
  best_scaling_phase:   string;
  risk_of_stagnation:   number;
  stage_transitions:    Array<{day: number; from_stage: string; to_stage: string; capital: number}>;
  days:                 DayResult[];
  growth_curve_summary: Record<string, number>;
}

// ─── Sentiment ───────────────────────────────────────────────
export interface SentimentSummary {
  global_sentiment:  number;
  post_count:        number;
  zone_gank_scores:  Record<string, number>;
  top_mentions:      Array<{
    reddit_id:       string;
    title:           string;
    score:           number;
    sentiment_score: number;
    gank_mentions:   number;
    zone_mentions:   string[];
  }>;
}

// ─── Kill Heatmap ────────────────────────────────────────────
export interface KillPoint {
  zone:      string;
  cargo:     number;
  attackers: number;
  time:      string;
}

export interface HeatmapResponse {
  total: number;
  kills: KillPoint[];
}
