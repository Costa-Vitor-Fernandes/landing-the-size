/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: '#111110',
        cream: '#F6F3EA',
        sand: '#E9E3D5',
        lime: '#D9FF57',
        moss: '#1F3B2C',
        coral: '#FF6B4A',
        muted: '#6C6A61',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'Arial', 'sans-serif'],
        display: ['"Overpass Variable"', 'Overpass', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 24px 70px -28px rgba(17, 17, 16, 0.28)',
        card: '0 2px 0 rgba(17, 17, 16, 0.06), 0 20px 50px -32px rgba(17, 17, 16, 0.35)',
      },
      opacity: {
        8: '0.08',
        12: '0.12',
      },
      backgroundImage: {
        'grid-warm':
          'linear-gradient(rgba(17,17,16,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(17,17,16,0.055) 1px, transparent 1px)',
      },
      backgroundSize: {
        grid: '42px 42px',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-9px)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fadeUp 0.7s cubic-bezier(0.22, 1, 0.36, 1) both',
        float: 'float 6s ease-in-out infinite',
        'pulse-soft': 'pulseSoft 2.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
