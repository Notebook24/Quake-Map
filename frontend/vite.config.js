// Vite = the dev server and bundler. `npm run dev` -> http://localhost:5173
// (5173 is the origin the backend's ALLOWED_ORIGINS allows by default.)
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});
