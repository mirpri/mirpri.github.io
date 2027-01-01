import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import * as esbuild from 'esbuild';

const watch = process.argv.includes('--watch');

mkdirSync('dist', { recursive: true });

const shared = {
  entryPoints: ['src/index.ts'],
  bundle: true,
  sourcemap: true,
  target: ['es2022'],
  minify: !watch,
};

function syncToSitePublic() {
  const targetDir = resolve('../../site/public/shell');
  if (existsSync(resolve('../../site'))) {
    mkdirSync(targetDir, { recursive: true });
    if (existsSync('dist/shell.css')) {
      copyFileSync('dist/shell.css', resolve(targetDir, 'shell.css'));
    }
    if (existsSync('dist/shell.iife.js')) {
      copyFileSync('dist/shell.iife.js', resolve(targetDir, 'shell.iife.js'));
    }
    if (existsSync('dist/theme-init.js')) {
      copyFileSync('dist/theme-init.js', resolve(targetDir, 'theme-init.js'));
    }
  }
}

if (watch) {
  copyFileSync('src/shell.css', 'dist/shell.css');
  const ctx = await esbuild.context({
    ...shared,
    format: 'esm',
    outfile: 'dist/index.mjs',
  });
  await ctx.watch();
  console.log('[@mirpri/shell] watching...');
} else {
  await Promise.all([
    esbuild.build({
      ...shared,
      format: 'esm',
      outfile: 'dist/index.mjs',
    }),
    esbuild.build({
      ...shared,
      format: 'iife',
      globalName: 'MirpriShell',
      outfile: 'dist/shell.iife.js',
    }),
    esbuild.build({
      entryPoints: ['src/theme-init.ts'],
      bundle: true,
      format: 'iife',
      target: ['es2022'],
      minify: true,
      outfile: 'dist/theme-init.js',
    }),
    esbuild.build({
      entryPoints: ['src/shell.css'],
      bundle: true,
      minify: true,
      outfile: 'dist/shell.css',
    }),
  ]);

  writeFileSync(
    'dist/_headers',
    [
      '/*',
      '  Access-Control-Allow-Origin: *',
      '  Cache-Control: public, max-age=3600, stale-while-revalidate=86400',
      '',
    ].join('\n')
  );

  execSync('npx --no-install tsc --emitDeclarationOnly', { stdio: 'inherit' });
  syncToSitePublic();
  console.log('[@mirpri/shell] built dist/{index.mjs, shell.iife.js, theme-init.js, shell.css, index.d.ts, _headers}');
}
