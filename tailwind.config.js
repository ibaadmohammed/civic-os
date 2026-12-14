
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './hooks/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'var(--primary)',
          foreground: 'var(--text-on-primary)',
        },
        background: 'var(--bg)',
        foreground: 'var(--text-primary)',
        surface: 'var(--surface)',
        border: 'var(--border)',
        ring: 'var(--primary)',
        muted: {
          DEFAULT: 'var(--surface-hover)',
          foreground: 'var(--text-body)',
        },
        secondary: {
          DEFAULT: 'var(--surface-tint)',
          foreground: 'var(--text-primary)',
        },
        destructive: {
          DEFAULT: '#dc2626',
          foreground: '#ffffff',
        },
        white: 'var(--surface)',
        gray: {
          50: 'var(--grey-50)',
          100: 'var(--grey-100)',
          200: 'var(--grey-200)',
          400: 'var(--grey-400)',
          500: 'var(--grey-500)',
          600: 'var(--grey-600)',
          800: 'var(--grey-800)',
          900: 'var(--grey-900)',
        },
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      boxShadow: {
        soft: 'var(--shadow-sm)',
        card: 'var(--shadow-md)',
        elevated: 'var(--shadow-lg)',
      },
    },
  },
  plugins: [],
};
