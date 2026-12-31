/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./public/**/*.{html,js}'],
  theme: {
    extend: {
      colors: {
        cream:     'rgb(var(--rgb-bg-page) / <alpha-value>)',
        ivory:     'rgb(var(--rgb-bg-card) / <alpha-value>)',
        linen:     'rgb(var(--rgb-bg-pill) / <alpha-value>)',
        sand:      'rgb(var(--rgb-border-subtle) / <alpha-value>)',
        espresso:  'rgb(var(--rgb-text-primary) / <alpha-value>)',
        taupe:     'rgb(var(--rgb-text-muted) / <alpha-value>)',
        berry:     'rgb(var(--rgb-accent) / <alpha-value>)',
        berryDark: 'rgb(var(--rgb-accent-hover) / <alpha-value>)',
        berrySoft: 'rgb(var(--rgb-soft-accent-bg) / <alpha-value>)',
        berryEdge: 'rgb(var(--rgb-soft-accent-border) / <alpha-value>)',
        onAccent:  'rgb(var(--rgb-accent-text) / <alpha-value>)',
        softText:  'rgb(var(--rgb-soft-accent-text) / <alpha-value>)',
        avatarBg:  'rgb(var(--rgb-bg-avatar) / <alpha-value>)',
        backdrop:  'rgb(var(--rgb-backdrop) / <alpha-value>)'
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans:  ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};
