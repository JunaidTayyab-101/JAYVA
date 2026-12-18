/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#FAF6EF',
        emerald: { DEFAULT: '#073B2E', deep: '#052A21', soft: '#0E5240' },
        brass: '#C6A15B',
        bronze: '#77571F',
        rust: '#9C3921',
        terracotta: '#D96C47',
        sage: '#E3EBE0',
        charcoal: '#1C1A17',
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        body: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(28,26,23,.05), 0 8px 24px -12px rgba(7,59,46,.18)',
        lift: '0 2px 4px rgba(28,26,23,.06), 0 18px 36px -16px rgba(7,59,46,.28)',
      },
    },
  },
  plugins: [],
};
