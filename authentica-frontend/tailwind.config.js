/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Public Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        // Neutral base — cool slate, not pure black/white
        canvas: '#F5F6F8',
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#151A23',
          soft: '#3A4150',
          muted: '#6B7280',
          faint: '#9CA3AF',
        },
        line: {
          DEFAULT: '#E4E7EC',
          strong: '#D0D5DD',
        },
        // Confident single accent — deep seal-blue, not violet/indigo default
        accent: {
          50: '#EDF2F8',
          100: '#D8E3F0',
          300: '#8FA9C6',
          500: '#3A5B82',
          600: '#2C4A6E',
          700: '#213A57',
          900: '#152A40',
        },
        // Status system
        verified: {
          bg: '#EAF6EF',
          border: '#BEE3C9',
          fg: '#1B7A43',
          strong: '#0F5C31',
        },
        review: {
          bg: '#FDF3E2',
          border: '#F1D69A',
          fg: '#9A6A0A',
          strong: '#7A5308',
        },
        risk: {
          bg: '#FBEAEA',
          border: '#F0BFBE',
          fg: '#B3261E',
          strong: '#8C1D17',
        },
        unavailable: {
          bg: '#F1F2F4',
          border: '#DDE0E4',
          fg: '#667085',
          strong: '#4B5563',
        },
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
        lg: '10px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(21, 26, 35, 0.04)',
        popover: '0 4px 16px -4px rgba(21, 26, 35, 0.14)',
      },
    },
  },
  plugins: [],
}
