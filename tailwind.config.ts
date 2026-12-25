import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Dynamic Primary Color don Admin Settings
        primary: "var(--primary-color)",

        // Core Assurawy palette
        ink: "#1C1917",
        deep: "#064E3B",
        emerald: "#047857",
        emeraldLight: "#059669",
        gold: "#C5A059",
        goldLight: "#E7C98D",
        cream: "#FAF9F6",
        parchment: "#F3F0E9",
        sand: "#E7E5E0",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "sans-serif"],
        display: ["var(--font-playfair)", "Georgia", "serif"],
        body: ["var(--font-inter)", "sans-serif"],
        arabic: ["var(--font-amiri)", "serif"],
      },
      backgroundImage: {
        "arabesque": "url('/arabesque.svg')",
      },
      boxShadow: {
        card: "0 8px 30px -12px rgba(14, 59, 46, 0.25)",
      },
      borderRadius: {
        xl2: "1.25rem",
      },
    },
  },
  plugins: [],
};

export default config;