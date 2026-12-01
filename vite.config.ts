import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Content-Security-Policy for the production build (defence in depth against XSS from
 * imported diagram files). Only added on build: the dev server injects an inline
 * React Refresh preamble that a strict script-src would block.
 * - style-src 'unsafe-inline': React Flow positions nodes with inline styles.
 * - img-src data: blob:: the PNG export rasterises a data: SVG through an <img>.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // The live connection to the MCP server on this computer (mcp/bridge.ts).
  "connect-src 'self' ws://127.0.0.1:*",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const csp = (): Plugin => ({
  name: 'easygraphx-csp',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
});

export default defineConfig({
  plugins: [react(), tailwindcss(), csp()],
  server: {
    port: 3000,
  },
  build: {
    target: 'esnext',
  },
});
