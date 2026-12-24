import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
export default defineConfig({
  plugins: [tailwindcss()],
  esbuild: { jsx: "automatic" },
  build: {
    rollupOptions: {
      output: { manualChunks: { supabase: ["@supabase/supabase-js"] } },
      onwarn(warn, report) {
        if (
          warn.code === "MODULE_LEVEL_DIRECTIVE" &&
          warn.message.includes("use client")
        )
          return;
        report(warn);
      },
    },
  },
});
