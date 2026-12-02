import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// GitHub Pages serves this project from /lab/.
// Development keeps the root path for a simpler local workflow.
export default defineConfig(({ mode }) => ({
  base: mode === "development" ? "/" : "/lab/",
  server: {
    host: "::",
    port: 8080,
    hmr: { overlay: false },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
