/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./public/**/*.{html,js}'],
  theme: {
    extend: {
      colors: {
        cream:     '#FAF6F1',
        ivory:     '#FFFDF9',
        linen:     '#F2EAE1',
        sand:      '#E5DAD0',
        espresso:  '#2F2325',
        taupe:     '#7A6A6D',
        berry:     '#8E2942',
        berryDark: '#731E34',
        berrySoft: '#F6E6EA',
        berryEdge: '#D8AEB8'
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans:  ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};
