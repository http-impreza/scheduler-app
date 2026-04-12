/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#f4efe4",
        ink: "#102a43",
        signal: "#f25f3a",
        accent: "#2c7a7b",
        panel: "#fff9ef",
        line: "#d4c3a4",
      },
      boxShadow: {
        frame: "0 20px 40px rgba(16, 42, 67, 0.12)",
      },
      fontFamily: {
        sans: ["Avenir Next", "Segoe UI", "sans-serif"],
      },
    },
  },
  plugins: [],
};
