import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { UserProfile } from "@/types";

interface ProfileStore {
  profile:      UserProfile | null;
  sessionToken: string | null;
  setProfile:   (p: UserProfile) => void;
  setToken:     (t: string) => void;
  clearProfile: () => void;
}

export const useProfileStore = create<ProfileStore>()(
  persist(
    (set) => ({
      profile:      null,
      sessionToken: null,
      setProfile:   (profile) => set({ profile, sessionToken: profile.session_token }),
      setToken:     (sessionToken) => set({ sessionToken }),
      clearProfile: () => set({ profile: null, sessionToken: null }),
    }),
    {
      name: "albion-profile",
      partialize: (state) => ({
        profile:      state.profile,
        sessionToken: state.sessionToken,
      }),
    }
  )
);
