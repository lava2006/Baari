import { build } from 'esbuild';

await build({
  entryPoints: ['src/handler.ts', 'src/scheduler.ts', 'src/localServer.ts'],
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  minify: true,
  external: ['@aws-sdk/*'],
});

console.log('API build complete: dist/handler.js, dist/scheduler.js, dist/localServer.js');
