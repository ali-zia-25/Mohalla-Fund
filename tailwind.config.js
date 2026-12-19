/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        civic: {
          forest: '#123D32',
          'forest-dark': '#0D2D25',
          'forest-light': '#1A5243',
          emerald: '#24765C',
          'emerald-hover': '#1B604B',
          gold: '#D4B36B',
          'gold-soft': '#FBF6EA',
          bg: '#F5F7F4',
          card: '#FFFFFF',
          text: '#172B25',
          muted: '#4C5E56',
          border: '#DDE5DF',
          soft: '#E6F1EB',
          success: '#15803D',
          warning: '#B45309',
          error: '#B91C1C',
          info: '#2563EB',
        },
      },
      fontFamily: {
        heading: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(18, 61, 50, 0.04), 0 1px 3px 0 rgba(18, 61, 50, 0.06)',
        elevated: '0 10px 25px -5px rgba(18, 61, 50, 0.08), 0 8px 10px -6px rgba(18, 61, 50, 0.04)',
      },
      borderRadius: {
        card: '14px',
        control: '10px',
      },
    },
  },
  plugins: [],
};
