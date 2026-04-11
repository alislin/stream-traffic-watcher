import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import replace from '@rollup/plugin-replace';
import copy from 'rollup-plugin-copy';

export default {
  input: {
    server: 'server.js',
    app: 'app.js',
    utils: 'src/utils.js',
    update: 'src/update.js',
  },
  output: {
    dir: 'dist',
    format: 'cjs',
    entryFileNames: '[name].cjs',
    chunkFileNames: 'chunk-[hash].cjs',
  },
  plugins: [
    resolve(),
    commonjs(),
    replace({
      preventAssignment: true,
      values: {
        'process.env.NODE_ENV': JSON.stringify('production')
      }
    }),
    {
      name: 'clean-dist',
      buildStart: async () => {
        const fs = await import('fs-extra');
        fs.default.removeSync('dist');
        console.log('Cleaned /dist directory');
      }
    },
    copy({
      targets: [
        { src: 'index.html', dest: 'dist' },
        { src: 'settings.html', dest: 'dist' }
      ]
    }),
    {
      name: 'copy-after-build',
      writeBundle: async () => {
        const fs = await import('fs-extra');
        fs.default.removeSync('apps/electron-app/app');
        fs.default.ensureDirSync('apps/electron-app/app');
        fs.default.copyFile('version.json', 'apps/electron-app/app/version.json');
        fs.default.copySync('dist', 'apps/electron-app/app', { overwrite: true });
        console.log('Copied /dist to /electron-app/app');

        fs.default.removeSync('apps/neu-app/app');
        fs.default.ensureDirSync('apps/neu-app/app');
        fs.default.copyFile('version.json', 'apps/neu-app/app/version.json');
        fs.default.copySync('dist', 'apps/neu-app/app', { overwrite: true });
        console.log('Copied /dist to /neu-app/app');
      }
    }
  ]
};
