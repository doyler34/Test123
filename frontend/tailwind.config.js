/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        albion: {
          gold:   "#D4A017",
          silver: "#C0C0C0",
          dark:   "#0F1117",
          panel:  "#1A1E2E",
          border: "#2A2F45",
          accent: "#4F6EF7",
          green:  "#22C55E",
          red:    "#EF4444",
          yellow: "#EAB308",
          orange: "#F97316",
        },
      },
      fontFamily: {
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
