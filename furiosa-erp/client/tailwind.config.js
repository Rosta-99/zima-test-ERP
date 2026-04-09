/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        furiosa: {
          50: '#fef2f2',
          100: '#ffe1e1',
          200: '#ffc8c8',
          300: '#ffa2a2',
          400: '#ff6b6b',
          500: '#e94560',
          600: '#d62848',
          700: '#b31d3b',
          800: '#951b37',
          900: '#7f1a35',
        },
        dark: {
          50: '#f5f5f6',
          100: '#e5e5e8',
          200: '#cdced3',
          300: '#abadb5',
          400: '#82848f',
          500: '#676974',
          600: '#585963',
          700: '#4b4c54',
          800: '#1a1a2e',
          900: '#16162a',
          950: '#0f0f1e',
        },
      },
    },
  },
  plugins: [],
};
