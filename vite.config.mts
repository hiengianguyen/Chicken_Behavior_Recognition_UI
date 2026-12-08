import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const mobileHttps = process.env.VITE_MOBILE_HTTPS === "1";
const projectDirectory = dirname(fileURLToPath(import.meta.url));
const certDirectory = resolve(projectDirectory, ".certs");

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    ...(mobileHttps
      ? {
          https: {
            pfx: readFileSync(resolve(certDirectory, "server.pfx")),
            passphrase: readFileSync(resolve(certDirectory, "passphrase"), "utf8").trim()
          },
          proxy: {
            "/api": {
              target: "http://127.0.0.1:5000"
            }
          }
        }
      : {})
  }
});
