/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Titulares: Ibarra Real Nova, letra española del Quijote de 1780.
        title: ["'Ibarra Real Nova Variable'", 'Georgia', 'serif'],
        // Texto: Figtree, abierta y clara, para leerse bien a cualquier edad.
        sans: ["'Figtree Variable'", 'system-ui', 'sans-serif'],
      },
      colors: {
        cal: '#F5F8F3', // pared encalada
        salvia: '#DDE8DA', // pared del boceto
        pared: '#17452F', // verde Ecopuerta, pared de la portada
        hoja: '#2B7343', // verde para texto y botones sobre claro
        brote: '#A5DBA6', // verde del brote sobre oscuro
        sapelli: '#3B1C12',
        pino: '#E7C487',
        tinta: { DEFAULT: '#16241B', suave: '#4A584E' },
      },
      maxWidth: { page: '1320px' },
    },
  },
  plugins: [],
}
