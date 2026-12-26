/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  safelist: [
    'bg-amber-500', 'bg-blue-500', 'bg-blue-500', 'bg-red-500', 'bg-gray-500',
    'text-amber-400', 'text-blue-400', 'text-blue-400', 'text-red-400', 'text-gray-400',
    'border-amber-500', 'border-blue-500', 'border-blue-500', 'border-red-500',
  ],
  theme: {
    extend: {
      colors: {
        'brand': {
          50:  '#FDF0E3',
          100: '#FAD9B3',
          500: '#C8651A',   // primary accent
          600: '#A04E10',   // hover
          900: '#1A1814',   // near-black
        },
        'warm': {
          50:  '#FAFAF8',   // page bg
          100: '#F5F3EE',   // card bg alt
          200: '#ECEAE4',   // borders
          600: '#6B6560',   // secondary text
          800: '#2E2B27',   // primary text
          900: '#1A1814',   // headings
        },
        // Premium Dark mode SaaS palette
        'premium-bg': '#0B0F19',
        'premium-sidebar': '#111827',
        'premium-card': '#1E293B',
        'premium-hover': '#273449',
        'premium-border': '#334155',
        'premium-primary': '#3B82F6',
        'premium-success': '#3B82F6',
        'premium-warning': '#F59E0B',
        'premium-danger': '#EF4444',
        'premium-muted': '#94A3B8',
        'premium-text': '#F8FAFC',
      },
      fontFamily: {
        'display': ['"Upen Sans"', '"Playfair Display"', 'Georgia', 'serif'],
        'ui':      ['"Upen Sans"', 'system-ui', 'sans-serif'],
        'sans':    ['"Upen Sans"', 'system-ui', 'sans-serif'],
      },
      fontWeight: {
        thin:       '300',
        extralight: '300',
        light:      '300',
        normal:     '400',
        medium:     '500',
        semibold:   '500',
        bold:       '500',
        extrabold:  '500',
        black:      '600',
      },
      fontSize: {
        'xs':   ['0.725rem', { lineHeight: '1.05rem' }],
        'sm':   ['0.84rem',  { lineHeight: '1.25rem' }],
        'base': ['0.9375rem',{ lineHeight: '1.45rem' }],
        'lg':   ['1.08rem',  { lineHeight: '1.55rem' }],
        'xl':   ['1.25rem',  { lineHeight: '1.7rem'  }],
        '2xl':  ['1.55rem',  { lineHeight: '1.95rem' }],
        '3xl':  ['1.95rem',  { lineHeight: '2.25rem' }],
        '4xl':  ['2.4rem',   { lineHeight: '2.65rem' }],
        '5xl':  ['3.15rem',  { lineHeight: '1.08'    }],
      },
      borderRadius: {
        'card':   '16px',
        'button': '12px',
        'pill':   '999px',
      },
      boxShadow: {
        'card':  '0 2px 12px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)',
        'float': '0 8px 32px rgba(0,0,0,0.14), 0 2px 8px rgba(0,0,0,0.08)',
        'premium': '0 4px 20px -2px rgba(0, 0, 0, 0.3), 0 2px 8px -1px rgba(0, 0, 0, 0.2)',
      },
      keyframes: {
        popIn: {
          'from': { opacity: '0', transform: 'scale(0.85)' },
          'to': { opacity: '1', transform: 'scale(1)' },
        },
        slideUp: {
          'from': { opacity: '0', transform: 'translateY(20px)' },
          'to': { opacity: '1', transform: 'translateY(0)' },
        },
        cartSlideUp: {
          'from': { transform: 'translateY(100%)' },
          'to': { transform: 'translateY(0)' },
        },
        pricePop: {
          '0%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.12)' },
          '100%': { transform: 'scale(1)' },
        },
        pulseDot: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' },
        },
        shimmer: {
          'from': { backgroundPosition: '200% 0' },
          'to': { backgroundPosition: '-200% 0' },
        }
      },
      animation: {
        'pop-in':      'popIn 250ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        'slide-up':    'slideUp 400ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        'cart-in':     'cartSlideUp 400ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        'price-pop':   'pricePop 200ms ease-out',
        'pulse-dot':   'pulseDot 1.5s ease-in-out infinite',
        'shimmer':     'shimmer 1.4s infinite',
      }
    },
  },
  plugins: [],
};
