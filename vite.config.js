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
        mantenimientoProveedores: resolve(
          import.meta.dirname,
          "src/pages/mantenimientoProveedores.html"
        ),
        perfil: resolve(import.meta.dirname, "src/pages/perfil.html"),
        about: resolve(import.meta.dirname, "src/pages/about.html"),
        transacciones: resolve(import.meta.dirname, "src/pages/transacciones.html"),
        mantenimientoMateriales: resolve(
          import.meta.dirname,
          "src/pages/mantenimientoMateriales (2).html"
        ),
        mantenimientoBarberos: resolve(
          import.meta.dirname,
          "src/pages/mantenimientoBarberos (2).html"
        )
      }
    }
  }
});
