/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        snip: {
          primary: '#1C1A14',
          accent: '#FFD84A',
          danger: '#D6393D',
          success: '#10B981',
          ink: '#1C1A14',
          surface: '#FFFFFF',
          bg: '#F7F7F5',
          muted: '#EFEDE4',
          // Neo-Pop Dark Mode Tokens
          dark: {
            bg: '#0B132B',
            surface: '#162238',
            card: '#1C2844',
            ink: '#F4F7FB',
            border: '#2E3D5C',
            muted: '#1F2C4A',
          }
        }
      },
      boxShadow: {
        'neo-low': '2px 2px 0px #1C1A14',
        'neo': '4px 4px 0px #1C1A14',
        'neo-deep': '6px 6px 0px #1C1A14',
        'neo-press': '1px 1px 0px #1C1A14',
        'neo-dark': '4px 4px 0px #030712',
        'neo-dark-low': '2px 2px 0px #030712',
      },
      borderWidth: {
        '2': '2px',
        '3': '3px',
      },
      borderRadius: {
        'sm': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
        '2xl': '36px',
      },
      fontFamily: {
        sans: ['"Familjen Grotesk"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
