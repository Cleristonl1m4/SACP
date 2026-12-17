/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './comissao/index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        page: '#08284b',
        surface: {
          DEFAULT: '#0b315b',
          raised: '#10416f',
          hover: '#164f82',
        },
        line: {
          DEFAULT: '#286296',
          strong: '#4384b8',
        },
        ink: {
          DEFAULT: '#f4f8fc',
          muted: '#b5c8db',
        },
        accent: {
          DEFAULT: '#f28c00',
          hover: '#ff9c1a',
          fg: '#08284b',
        },
        ok: '#35c878',
        bad: '#ff5a52',
        info: '#67b7e8',
        warn: '#f28c00',
      },
      borderRadius: {
        control: '1rem',
        card: '28px',
        modal: '32px',
      },
      boxShadow: {
        card: '0 0.65rem 1.5rem rgb(0 0 0 / 24%)',
        alert: '0 0.25rem 0.8rem rgb(0 0 0 / 24%)',
      },
      ringColor: {
        focus: 'rgb(242 140 0 / 42%)',
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      maxWidth: {
        shell: '76rem',
      },
    },
  },
  plugins: [],
};
