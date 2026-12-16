/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        apple: {
          bg: {
            DEFAULT: "#F5F7FC",
            dark: "#0B1020",
          },
          surface: {
            DEFAULT: "#FFFFFF",
            dark: "#151C2D",
          },
          elevated: {
            DEFAULT: "#EDF1F9",
            dark: "#202A40",
          },
          text: {
            DEFAULT: "#182238",
            dark: "#F1F4FA",
          },
          secondary: {
            DEFAULT: "#526079",
            dark: "#A4B0C8",
          },
          border: {
            DEFAULT: "#DCE3EF",
            dark: "#2A354C",
          },
          accent: {
            DEFAULT: "#4858C9",
            hover: "#3D4CB5",
            dark: "#6375E8",
            darkHover: "#4858C9",
          },
          success: "#16845C",
          error: "#C83939",
          warning: "#A65B08",
        },
      },
      fontFamily: {
        sans: [
          '"SF Pro Display"',
          '"SF Pro Text"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"Inter"',
          "system-ui",
          "sans-serif",
        ],
        mono: [
          '"SF Mono"',
          '"JetBrains Mono"',
          "ui-monospace",
          "Menlo",
          "Monaco",
          "monospace",
        ],
      },
      borderRadius: {
        "apple-card": "24px",
        "apple-btn": "14px",
      },
      boxShadow: {
        "apple-subtle": "0 2px 10px rgba(0, 0, 0, 0.04), 0 1px 3px rgba(0, 0, 0, 0.02)",
        "apple-card": "0 10px 30px -4px rgba(0, 0, 0, 0.06), 0 4px 12px -2px rgba(0, 0, 0, 0.03)",
        "apple-floating": "0 20px 40px -10px rgba(0, 0, 0, 0.12), 0 8px 16px -4px rgba(0, 0, 0, 0.06)",
        "apple-dark": "0 10px 30px -4px rgba(0, 0, 0, 0.5), 0 4px 12px -2px rgba(0, 0, 0, 0.3)",
      },
      animation: {
        shimmer: "shimmer 1.8s infinite linear",
        pulseFast: "pulse 1.2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
    },
  },
  plugins: [],
}
