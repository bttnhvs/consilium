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
        // Search quality check (pnpm eval:search); not part of a release.
        ...(process.env.NODE_ENV !== 'production'
          ? [
              {
                entryName: 'eval-search',
                entryPath: './src/eval/search.eval.ts',
              },
            ]
          : []),
      ],
      tsConfig: './tsconfig.app.json',
      assets: ['./src/assets'],
      optimization: false,
      outputHashing: 'none',
      generatePackageJson: true,
      sourceMap: true,
    }),
  ],
};
