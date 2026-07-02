import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Neutral design-tool palette (dark workspace chrome).
        panel: "#16161a",
        "panel-2": "#1e1e24",
        "panel-3": "#26262e",
        line: "#33333d",
        ink: "#e7e7ea",
        muted: "#9a9aa6",
        accent: "#6ee7b7",
      },
      fontFamily: {
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
