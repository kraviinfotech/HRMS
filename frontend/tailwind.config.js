/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
      },
      colors: {
        brand: {
          50: "#e8f7f5",
          100: "#c7ebe6",
          300: "#6bc5bb",
          500: "#22988f",
          600: "#137d78",
          700: "#0d6661",
          800: "#0b514d",
        },
      },
    },
  },
  plugins: [],
};
