/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx,js,jsx}"],
  safelist: [
    // dApp checker banner — dynamic classes
    "bg-gradient-to-r",
    "from-red-600/95", "to-red-700/95", "border-red-400/40",
    "from-amber-500/95", "to-amber-600/95", "border-amber-300/40",
    "border-b-2",
    "bg-white/20", "bg-white/35",
    "backdrop-blur-xl",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Space Grotesk'", "system-ui", "-apple-system", "sans-serif"],
        mono: ["'Geist Mono'", "'SF Mono'", "Consolas", "monospace"],
      },
      colors: {
        wallo: {
          primary: "#beff00",
          "primary-dark": "#a3d900",
          danger: "#f87171",
          success: "#4ade80",
          warning: "#facc15",
          bg: "#0a0a0a",
          card: "#141414",
          surface: "#1a1a1a",
          hover: "#1a1a1a",
          border: "#222222",
          muted: "#888888",
          secondary: "#b1b1b1",
        },
      },
      animation: {
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
      },
      keyframes: {
        "pulse-glow": {
          "0%, 100%": { opacity: "1", boxShadow: "0 0 8px rgba(52, 199, 89, 0.5)" },
          "50%": { opacity: "0.7", boxShadow: "0 0 16px rgba(52, 199, 89, 0.3)" },
        },
      },
    },
  },
  plugins: [],
}