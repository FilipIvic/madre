import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

// Fills the Advent menu into the structured data in index.html from src/adventMenu.json,
// so the menu Google reads never drifts from the one on the page.
function adventStructuredData(): Plugin {
  return {
    name: 'advent-structured-data',
    transformIndexHtml(html) {
      type Dish = { price: number; hr: { name: string; desc: string } };
      const advent: { food: Dish[]; sweet: Dish[] } = JSON.parse(readFileSync('src/adventMenu.json', 'utf8'));
      const items = [...advent.food, ...advent.sweet].map(({ price, hr }) => ({
        '@type': 'MenuItem',
        name: hr.name,
        ...(hr.desc && { description: hr.desc.replace(/ • /g, ', ') }),
        offers: { '@type': 'Offer', price: String(price), priceCurrency: 'EUR' },
      }));
      return html.replace('"__ADVENT_MENU__"', JSON.stringify(items));
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), adventStructuredData()],
  server: {
    // In dev, forward /api/* to `netlify functions:serve` (see `npm run dev:api`).
    // We don't run the site through `netlify dev`: its SPA rewrite (/* → /index.html)
    // swallows Vite's module requests (/src/main.tsx, /@vite/client) and breaks the page.
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        rewrite: (p) => p.replace(/^\/api/, '/.netlify/functions'),
      },
    },
  },
});
