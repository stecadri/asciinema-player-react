/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'terminal-bg': 'var(--terminal-bg)',
        'terminal-surface': 'var(--terminal-surface)',
        'terminal-border': 'var(--terminal-border)',
        'terminal-text': 'var(--terminal-text)',
        'terminal-accent': 'var(--terminal-accent)',
        'terminal-green': 'var(--terminal-green)',
        'terminal-yellow': 'var(--terminal-yellow)',
        'terminal-red': 'var(--terminal-red)',
        'terminal-purple': 'var(--terminal-purple)',
      }
    },
  },
  plugins: [],
}
