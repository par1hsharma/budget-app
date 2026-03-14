/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        bg: '#0f0f1a',
        card: '#1e1e2e',
        sidebar: '#141428',
        accent: '#6c63ff',
        income: '#10b981',
        expense: '#ef4444',
        warning: '#f59e0b',
      },
    },
  },
  plugins: [],
}
