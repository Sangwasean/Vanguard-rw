import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#12241B',
        chalk: '#F5F8F6',
        line: '#D9E3DD',
        mute: '#5B6E64',
        danger: '#B3261E',
        lake: '#1479B8',
        pitch: { DEFAULT: '#1D6B45', dark: '#124A2F', soft: '#E3F0E8' },
        sun: { DEFAULT: '#F5B700', soft: '#FFF3CC' },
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
