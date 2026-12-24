import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento, os pedidos /api vão para o servidor Node (porta 3000)
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
});
