/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  theme: {
    extend: {
      fontFamily: {
        zen: ['ZenDots-Regular', 'sans-serif'],
        inter: ['Inter-Regular', 'sans-serif'],
      },
    }
  },
  plugins: [],
}
