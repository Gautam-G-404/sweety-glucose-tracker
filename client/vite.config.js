import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default {
  plugins: [react(), tailwind()],
  server: { proxy: { "/api": "http://127.0.0.1:3000" } },
  test: { environment: "jsdom" },
};
