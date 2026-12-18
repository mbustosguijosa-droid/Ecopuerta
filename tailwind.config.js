/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        heading: ["'Fraunces'", 'Georgia', 'serif'],
        body: ["'Hanken Grotesk'", 'system-ui', 'sans-serif'],
      },
      colors: {
        // Verde identitario de Ecopuerta Factory
        eco: {
          DEFAULT: '#3FA45B',
          light: '#6BCB85',
          deep: '#1F6B37',
          ink: '#2B7343', // verde legible sobre papel
        },
        // Papel cálido (paredes y lacados blancos de las fotos) y tinta
        paper: { DEFAULT: '#F2EEE6', deep: '#E8E1D4' },
        ink: { DEFAULT: '#171C18', soft: '#545A53' },
        wood: { DEFAULT: '#7A4520', dark: '#4A2614' },
        night: '#0E110F',
      },
      maxWidth: { page: '1320px' },
    },
  },
  plugins: [],
}
