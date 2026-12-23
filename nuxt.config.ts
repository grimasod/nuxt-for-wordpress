// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  telemetry: false,
  devtools: { enabled: true },
  modules: [
    '@nuxt/eslint',
    '@pinia/nuxt',
    '@nuxtjs/tailwindcss',
  ],
  srcDir: 'src/',
  tailwindcss: {
    cssPath: '~/assets/css/tailwind.css',
  },
  typescript: {
    strict: true,
  },
  runtimeConfig: {
    apiKey: '',
    public: {
      apiBase: '',
      gtagConfig: '',
    },
  },
})
