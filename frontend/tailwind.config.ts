import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#12241B',
        chalk: '#F5F8F6',
        canvas: '#F2F5F3',
        line: '#D9E3DD',
        mute: '#5B6E64',
        danger: '#B3261E',
        lake: '#1479B8',
        pitch: { DEFAULT: '#1D6B45', dark: '#124A2F', soft: '#E3F0E8' },
        sun: { DEFAULT: '#F5B700', soft: '#FFF3CC' },
      },
      boxShadow: {
        card: '0 1px 2px rgba(18, 36, 27, 0.04), 0 4px 16px rgba(18, 36, 27, 0.05)',
        lift: '0 2px 4px rgba(18, 36, 27, 0.06), 0 12px 32px rgba(18, 36, 27, 0.08)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;
