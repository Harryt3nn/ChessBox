/*apps/desktop/webpack.plugins.ts*/

import path from 'path';
import { DefinePlugin } from 'webpack';
import type IForkTsCheckerWebpackPlugin from 'fork-ts-checker-webpack-plugin';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const ForkTsCheckerWebpackPlugin: typeof IForkTsCheckerWebpackPlugin = require('fork-ts-checker-webpack-plugin');

// the API address is fixed per build (set CHESSBOX_API_URL when packaging a release);
// the default is the Pi over Tailscale until the public address exists.
// Written back to the environment so src/index.html builds its CSP from the same address.
process.env.CHESSBOX_API_URL ??= 'http://100.79.222.16:3001/trpc';

export const plugins = [
  new ForkTsCheckerWebpackPlugin({
    logger: 'webpack-infrastructure',
    typescript: {
      configFile: path.resolve(__dirname, '..', '..', 'tsconfig.json'),
    },
  }),
  new DefinePlugin({ __API_URL__: JSON.stringify(process.env.CHESSBOX_API_URL) }),
];