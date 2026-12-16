import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';

// Puts the FoodCloud logo path (src/foodcloud-logo.svg) into the loading screen in index.html.
const LOGO_D = readFileSync(new URL('./src/foodcloud-logo.svg', import.meta.url), 'utf8').match(/ d="([^"]+)"/)[1];
const logo = { name: 'fc-logo', transformIndexHtml: (html) => html.replace('%FC_LOGO_D%', LOGO_D) };

export default defineConfig({ plugins: [logo, react(), viteSingleFile()], build: { chunkSizeWarningLimit: 4000 } });
