/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          500: '#6366F1',
          DEFAULT: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
        },
        ink: { DEFAULT: '#111827', soft: '#374151', muted: '#6B7280' },
        accent: { DEFAULT: '#06B6D4', 50: '#ECFEFF', 700: '#0E7490' },
        canvas: '#F8FAFC',
        line: '#E2E8F0',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Instrument Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        lift: '0 1px 2px rgba(17,24,39,.06), 0 8px 24px -12px rgba(17,24,39,.18)',
      },
    },
  },
  plugins: [],
};
