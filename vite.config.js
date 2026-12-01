import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, "index.html"),
        login: resolve(import.meta.dirname, "src/pages/login.html"),
        dashboard: resolve(import.meta.dirname, "src/pages/dashboard.html"),
        mantenimientoServicios: resolve(
          import.meta.dirname,
          "src/pages/mantenimientoServicios.html"
        ),
        transacciones: resolve(import.meta.dirname, "src/pages/transacciones.html")
      }
    }
  }
});
