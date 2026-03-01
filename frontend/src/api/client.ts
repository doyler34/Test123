import axios from "axios";
import { useProfileStore } from "@/stores/profileStore";

const BASE = import.meta.env.VITE_API_BASE ?? "/api/v1";

export const api = axios.create({ baseURL: BASE });

// Inject session token on every request
api.interceptors.request.use((config) => {
  const token = useProfileStore.getState().sessionToken;
  if (token) {
    config.headers["X-Session-Token"] = token;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const msg =
      err?.response?.data?.detail ?? err?.message ?? "Unknown error";
    return Promise.reject(new Error(msg));
  }
);

// ── Typed API calls ───────────────────────────────────────────

import type {
  UserProfile,
  UserProfileCreate,
  RouteResponse,
  SimulationRequest,
  SimulationResult,
  SentimentSummary,
  HeatmapResponse,
} from "@/types";

export const profileApi = {
  create: (data: UserProfileCreate) =>
    api.post<UserProfile>("/profile", data).then((r) => r.data),
  get: () =>
    api.get<UserProfile>("/profile").then((r) => r.data),
  update: (data: Partial<UserProfileCreate>) =>
    api.patch<UserProfile>("/profile", data).then((r) => r.data),
};

export const routesApi = {
  opportunities: (params: { cargo_value?: number; raw_profit?: number }) =>
    api.get<RouteResponse>("/routes/opportunities", { params }).then((r) => r.data),
  heatmap: () =>
    api.get<HeatmapResponse>("/routes/heatmap").then((r) => r.data),
};

export const marketApi = {
  opportunities: (params?: { limit?: number; strategy?: string; min_roi?: number }) =>
    api.get("/market/opportunities", { params }).then((r) => r.data),
  prices: (itemId: string) =>
    api.get(`/market/prices/${itemId}`).then((r) => r.data),
  predictions: (params: { item_ids?: string; city?: string }) =>
    api.get("/market/predictions", { params }).then((r) => r.data),
  sentiment: () =>
    api.get<SentimentSummary>("/market/sentiment").then((r) => r.data),
};

export const craftingApi = {
  chain: (itemId: string, craftCity?: string) =>
    api
      .get(`/crafting/chain/${itemId}`, { params: { craft_city: craftCity } })
      .then((r) => r.data),
  best: (limit?: number) =>
    api.get("/crafting/best", { params: { limit } }).then((r) => r.data),
};

export const simulationApi = {
  run: (data: SimulationRequest) =>
    api.post<SimulationResult>("/simulation/run", data).then((r) => r.data),
  targets: (params: { target_silver: number; daily_roi?: number; loss_prob?: number }) =>
    api.get("/simulation/targets", { params }).then((r) => r.data),
};
