const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { paths } = require('../manifest');

// Stable relative URLs also work when the demo is served from a subdirectory.
const sampleApi = {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap('SampleApi', compilation => {
      compilation.hooks.processAssets.tapPromise({
        name: 'SampleApi',
        stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL,
      }, async () => {
        for (const resource of ['orders', 'tasks', 'members']) {
          const name = `api/${resource}.json`;
          const file = path.join(paths.src, name);
          compilation.fileDependencies.add(file);
          compilation.emitAsset(name, new compiler.webpack.sources.RawSource(await readFile(file)));
        }
      });
    });
  },
};

module.exports = [sampleApi];
