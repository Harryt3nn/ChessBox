/*apps/desktop/webpack.renderer.config.ts*/

import path from 'path';
import type { Configuration } from 'webpack';
import { rules } from './webpack.rules';
import { plugins } from './webpack.plugins';

const rendererRules = [
  // `import x from 'file?url'` copies the file into the build and gives its URL (used for the Stockfish worker + wasm)
  { resourceQuery: /url/, type: 'asset/resource' },
  // the privacy notice and terms are bundled as text so the sign-up form can show them offline
  { resourceQuery: /raw/, type: 'asset/source' },
  ...rules,
  {
    test: /\.css$/,
    exclude: /\.module\.css$/,
    use: [{ loader: 'style-loader' }, { loader: 'css-loader' }],
  },
  {
    test: /\.module\.css$/,
    use: [
      { loader: 'style-loader' },
      {
        loader: 'css-loader',
        options: {
          modules: {
            localIdentName: '[name]__[local]--[hash:base64:5]',
            // lets kebab-case classes (.topbar-actions) be used as styles.topbarActions
            exportLocalsConvention: 'camelCase',
          },
        },
      },
    ],
  },
];

export const rendererConfig: Configuration = {
  entry: './src/renderer.tsx',
  module: {
    rules: rendererRules,
  },
  plugins,
  resolve: {
    extensions: ['.js', '.ts', '.jsx', '.tsx', '.css'],
    alias: {
      '@chessbox/shared/router': path.resolve(__dirname, '..', '..', 'vendor', 'chessbox-server', 'packages', 'shared', 'src', 'router.ts'),
      '@chessbox/shared': path.resolve(__dirname, '..', '..', 'vendor', 'chessbox-server', 'packages', 'shared', 'src'),
    },
  },
};