/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        priju: {
          50: '#fff5fa',
          100: '#ffe6f1',
          400: '#ec4f9b',
          500: '#d6357f',
          600: '#b81e66',
          700: '#8d164d',
        },
      },
    },
  },
  plugins: [],
};
