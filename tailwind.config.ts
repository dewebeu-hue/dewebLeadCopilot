import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#f6f8fb",
        ink: "#172033",
        muted: "#627084",
        line: "#dce3ec",
        panel: "#ffffff",
        accent: "#2563eb",
        "accent-ink": "#0b3aa8",
        success: "#0f8f62",
        warning: "#c47a13",
        danger: "#c2413a"
      },
      boxShadow: {
        panel: "0 1px 2px rgba(23, 32, 51, 0.04), 0 8px 24px rgba(23, 32, 51, 0.06)"
      }
    }
  },
  plugins: []
};

export default config;
