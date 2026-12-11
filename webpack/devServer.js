// ---------------------
// @Loading Dependencies
// ---------------------

const
  manifest = require('./manifest'),
  path = require('node:path'),
  { isDocumentRequest, rootErrorLinks } = require('../scripts/error-page');


// ------------------
// @DevServer Configs
// ------------------

// Set HOST=0.0.0.0 explicitly when testing on the local network.

const devServer = {
  static: {
    directory: manifest.IS_PRODUCTION ? manifest.paths.build : manifest.paths.src,
    watch: true,
  },
  // Each dashboard page has its own HTML file. Serve the compiled error page
  // after webpack and static assets have had a chance to handle the request.
  setupMiddlewares(middlewares, server) {
    middlewares.push({
      name: 'dashboard-not-found',
      middleware(req, res, next) {
        if (!isDocumentRequest(req, req.path)) return next();
        const file = path.join(manifest.paths.build, '404.html');
        server.compiler.outputFileSystem.readFile(file, 'utf8', (error, html) => {
          if (error) return next(error);
          res.status(404).type('html').set('Cache-Control', 'no-store').send(rootErrorLinks(html));
        });
      },
    });
    return middlewares;
  },
  port: manifest.IS_PRODUCTION ? 3001 : 4000,
  compress: manifest.IS_PRODUCTION,
  client: {
    overlay: true,
    progress: !manifest.IS_PRODUCTION,
  },
  hot: !manifest.IS_PRODUCTION,
  host: process.env.HOST || '127.0.0.1',
  allowedHosts: 'auto',
  devMiddleware: {
    stats: {
      assets: true,
      children: false,
      chunks: false,
      hash: false,
      modules: false,
      publicPath: false,
      timings: true,
      version: false,
      warnings: true,
      colors: true,
    },
  },
};


// -----------------
// @Exporting Module
// -----------------

module.exports = devServer;
