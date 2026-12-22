import { defineConfig } from "vite";

export default defineConfig({
  base: "/Portfolio/",
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three/")) return "three";
        }
      }
    }
  }
});
