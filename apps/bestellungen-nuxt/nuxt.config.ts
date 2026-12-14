export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  srcDir: "src",
  ssr: false,
  devtools: { enabled: false },
  app: {
    baseURL: "/auftraege/",
    head: {
      title: "Bestellungen · Zentrale",
      htmlAttrs: { lang: "de" },
    },
  },
  css: ["~/style.css"],
  postcss: { plugins: { "@tailwindcss/postcss": {} } },
  vite: { server: { watch: { usePolling: true } } },
});
