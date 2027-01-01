const { NxAppWebpackPlugin } = require('@nx/webpack/app-plugin');
const { join } = require('path');

module.exports = {
  output: {
    path: join(__dirname, '../../dist/apps/api'),
    clean: true,
    ...(process.env.NODE_ENV !== 'production' && {
      devtoolModuleFilenameTemplate: '[absolute-resource-path]',
    }),
  },
  plugins: [
    new NxAppWebpackPlugin({
      target: 'node',
      compiler: 'tsc',
      main: './src/main.ts',
      // Second entry point: the background worker (same codebase).
      additionalEntryPoints: [
        { entryName: 'worker', entryPath: './src/worker.ts' },
        // Runs before the API in the release.
        { entryName: 'migrate', entryPath: './src/migrate.ts' },
        // Quality checks (pnpm eval:search, eval:consult); not in a release.
        ...(process.env.NODE_ENV !== 'production'
          ? [
              { entryName: 'seed-demo', entryPath: './src/demo/seed.ts' },
              {
                entryName: 'record-demo',
                entryPath: './src/demo/record.ts',
              },
              {
                entryName: 'eval-search',
                entryPath: './src/eval/search.eval.ts',
              },
              {
                entryName: 'eval-consult',
                entryPath: './src/eval/consult.eval.ts',
              },
            ]
          : []),
      ],
      tsConfig: './tsconfig.app.json',
      assets: [
        './src/assets',
        { input: 'apps/api', glob: 'start.sh', output: '.' },
        {
          input: 'apps/api/src/db/migrations',
          glob: '**/*',
          output: 'migrations',
        },
      ],
      optimization: false,
      outputHashing: 'none',
      generatePackageJson: true,
      sourceMap: true,
    }),
  ],
};
