import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { hostedMedia } from "./scripts/media.mjs";

export default defineConfig(({ mode }) => ({
  plugins: [react(), mode === "hosted" && hostedMedia()],
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        redesign: resolve(import.meta.dirname, "redesign/index.html"),
      },
    },
  },
}));
