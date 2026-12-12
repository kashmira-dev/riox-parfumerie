/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Premium Black & Gold system (storefront)
        ink: '#0A0A0A',
        matte: '#121212',
        espresso: '#1A1A1A',
        metallic: '#D4AF37',
        champagne: '#F7E7CE',
        softwhite: '#F5F5F5',
        // Legacy tokens (checkout / account / admin pages)
        obsidian: '#070709',
        charcoal: '#111115',
        'charcoal-2': '#17171d',
        gold: '#D4AF37',
        ivory: '#FAF8F5',
        midnight: '#101010',
        brandgold: '#C5A46D',
        goldmuted: '#A88B5B',
        ivorylight: '#F3EFE7',
      },
      fontFamily: {
        serif: ['"Playfair Display"', '"Cormorant Garamond"', 'Georgia', 'serif'],
        display: ['Cinzel', 'serif'],
        sans: ['Montserrat', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
