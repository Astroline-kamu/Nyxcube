export default {
  base: '/flight/',
  server: {
    port: 5178,
    strictPort: false,
  },
  build: {
    target: 'es2022',
    outDir: '../web/flight',
    emptyOutDir: true,
    sourcemap: false,
  },
};
