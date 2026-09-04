/** @type {import("tailwindcss").Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          green: "#00a651",
          greenHover: "#008f45",
          lightGreen: "#e8f8f0",
          softGreen: "#f0fdf4",
        },
      },
    },
  },
  plugins: [],
};
