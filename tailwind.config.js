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
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      colors: {
        wallo: {
          primary: "#0052ff",
          "primary-dark": "#0040cc",
          danger: "#ff3b30",
          success: "#34c759",
          warning: "#ff9500",
          bg: "#0a0a0f",
          card: "#12121a",
          hover: "#1a1a25",
          border: "#1e1e2e",
          muted: "#6b6b80",
          secondary: "#9999aa",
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