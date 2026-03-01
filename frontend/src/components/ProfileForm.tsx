import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { profileApi } from "@/api/client";
import { useProfileStore } from "@/stores/profileStore";
import toast from "react-hot-toast";
import type { UserProfileCreate, PvpTolerance, Playstyle } from "@/types";

const CITIES = [
  "Caerleon", "Bridgewatch", "Fort Sterling",
  "Lymhurst", "Martlock", "Thetford", "Brecilien",
];

export default function ProfileForm({ onComplete }: { onComplete: () => void }) {
  const setProfile = useProfileStore((s) => s.setProfile);
  const existingProfile = useProfileStore((s) => s.profile);

  const [form, setForm] = useState<UserProfileCreate>({
    available_silver: existingProfile?.available_silver ?? 500_000,
    gear_tier:        existingProfile?.gear_tier        ?? 4,
    mount_tier:       existingProfile?.mount_tier       ?? 4,
    carry_weight:     existingProfile?.carry_weight     ?? 27_000,
    pvp_tolerance:    existingProfile?.pvp_tolerance    ?? "blue_yellow",
    home_city:        existingProfile?.home_city        ?? "Caerleon",
    playstyle:        existingProfile?.playstyle        ?? "hybrid",
  });

  const createMutation = useMutation({
    mutationFn: profileApi.create,
    onSuccess: (data) => {
      setProfile(data);
      toast.success("Profile saved!");
      onComplete();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: profileApi.update,
    onSuccess: (data) => {
      setProfile(data);
      toast.success("Profile updated!");
      onComplete();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (existingProfile) {
      updateMutation.mutate(form);
    } else {
      createMutation.mutate(form);
    }
  };

  const field = (label: string, children: React.ReactNode) => (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">{label}</label>
      {children}
    </div>
  );

  const inputCls = "bg-albion-dark border border-albion-border rounded px-3 py-2 text-sm focus:border-albion-accent focus:outline-none";
  const selectCls = inputCls;

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {field("Available Silver",
        <input
          type="number"
          className={inputCls}
          value={form.available_silver}
          onChange={e => setForm(f => ({ ...f, available_silver: Number(e.target.value) }))}
          min={0}
        />
      )}

      {field("Gear Tier (1-8)",
        <input
          type="range" min={1} max={8}
          value={form.gear_tier}
          onChange={e => setForm(f => ({ ...f, gear_tier: Number(e.target.value) }))}
          className="accent-albion-accent"
        />
      )}
      <div className="text-albion-gold font-mono text-sm -mt-2">T{form.gear_tier}</div>

      {field("Mount Tier (1-8)",
        <input
          type="range" min={1} max={8}
          value={form.mount_tier}
          onChange={e => setForm(f => ({ ...f, mount_tier: Number(e.target.value) }))}
          className="accent-albion-accent"
        />
      )}
      <div className="text-albion-gold font-mono text-sm -mt-2">T{form.mount_tier}</div>

      {field("Carry Weight (kg)",
        <input
          type="number"
          className={inputCls}
          value={form.carry_weight}
          onChange={e => setForm(f => ({ ...f, carry_weight: Number(e.target.value) }))}
          min={1000} step={1000}
        />
      )}

      {field("Home City",
        <select
          className={selectCls}
          value={form.home_city}
          onChange={e => setForm(f => ({ ...f, home_city: e.target.value }))}
        >
          {CITIES.map(c => <option key={c}>{c}</option>)}
        </select>
      )}

      {field("PvP Tolerance",
        <select
          className={selectCls}
          value={form.pvp_tolerance}
          onChange={e => setForm(f => ({ ...f, pvp_tolerance: e.target.value as PvpTolerance }))}
        >
          <option value="blue_yellow">Blue / Yellow only (Safe)</option>
          <option value="red_allowed">Red zones allowed</option>
          <option value="black_capable">Black zone capable</option>
        </select>
      )}

      {field("Playstyle",
        <select
          className={selectCls}
          value={form.playstyle}
          onChange={e => setForm(f => ({ ...f, playstyle: e.target.value as Playstyle }))}
        >
          <option value="flipper">Flipper</option>
          <option value="crafter">Crafter</option>
          <option value="transporter">Transporter</option>
          <option value="hybrid">Hybrid</option>
        </select>
      )}

      <div className="md:col-span-2 pt-2">
        <button
          type="submit"
          disabled={isPending}
          className="w-full bg-albion-accent hover:bg-blue-600 disabled:opacity-50 text-white font-semibold py-2 rounded transition"
        >
          {isPending ? "Saving..." : existingProfile ? "Update Profile" : "Create Profile & Start"}
        </button>
      </div>
    </form>
  );
}
