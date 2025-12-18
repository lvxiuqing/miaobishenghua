export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        rounded: ['"Baloo 2"', 'ui-rounded', 'system-ui', 'sans-serif']
      },
      keyframes: {
        floaty: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' }
        },
        shine: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' }
        }
      },
      animation: {
        floaty: 'floaty 2.2s ease-in-out infinite',
        shine: 'shine 8s linear infinite'
      },
      boxShadow: {
        pop: '0 16px 0 0 rgba(0,0,0,0.85)'
      }
    }
  },
  plugins: []
}
