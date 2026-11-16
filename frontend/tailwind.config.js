/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Brand — used sparingly: CTAs, active states, accents
        'brand-red': '#E50914',
        'brand-red-dark': '#B20710',
        'brand-red-glow': '#FF2A3A',
        // Ink — dark surfaces
        'ink-black': '#0A0A0A',
        'ink-surface': '#141414',
        'ink-elevated': '#1F1F1F',
        'ink-border': '#2A2A2A',
        // White scale
        'pure-white': '#FFFFFF',
        'muted-white': '#A3A3A3',
        'hint-white': '#6B6B6B',
        // Subtle gold for ratings/badges (IMDb-style)
        'rating-gold': '#F5C518',
      },
      fontFamily: {
        sans: ['Inter', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        lg: '12px',
      },
      boxShadow: {
        'red-glow': '0 0 24px rgba(229, 9, 20, 0.25)',
        'red-glow-sm': '0 0 12px rgba(229, 9, 20, 0.18)',
        'card-hover': '0 8px 32px rgba(0, 0, 0, 0.6)',
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 200ms ease-out',
      },
    },
  },
  plugins: [],
}
