/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Public Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        pine: { DEFAULT: '#16372F', 2: '#22493F', 3: '#2E5C50', soft: '#E3ECE8' },
        canvas: '#F1F4F2',
        ink: '#1A2421',
        muted: '#5B6B66',
        line: '#D9E0DC',
        ochre: { DEFAULT: '#A8680F', soft: '#F8EBD6' },
        brick: { DEFAULT: '#B42318', soft: '#FBE4E1' },
        leaf: { DEFAULT: '#2F7A4F', soft: '#E0F0E6' },
        river: { DEFAULT: '#2F5D78', soft: '#E1ECF3' },
      },
    },
  },
  plugins: [],
};
