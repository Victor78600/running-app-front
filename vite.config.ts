// Configuration de Vite (serveur de développement et build du front)
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(), // JSX et rechargement à chaud des composants React
    tailwindcss(), // classes utilitaires Tailwind (ex : text-4xl)
  ],
})
