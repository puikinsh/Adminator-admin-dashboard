const
  path              = require('path'),
  manifest          = require('../manifest'),
  HtmlWebpackPlugin = require('html-webpack-plugin');

const titles = {
  'index': 'Adminator · Dashboard',
  'sales': 'Adminator · Sales report',
  'theme': 'Adminator · Theme customizer',
  'billing': 'Adminator · Billing',
  'projects': 'Adminator · Projects',
  'usage': 'Adminator · AI usage & costs',
  'automations': 'Adminator · Automations',
  'analyst': 'Adminator · Sales analyst',
  'email': 'Adminator · Email inbox',
  'calendar': 'Adminator · Calendar',
  'chat': 'Adminator · Chat',
  'compose': 'Adminator · Compose',
  'charts': 'Adminator · Charts',
  'forms': 'Adminator · Forms',
  'ui': 'Adminator · UI Elements',
  'buttons': 'Adminator · Buttons',
  'basic-table': 'Adminator · Basic Table',
  'workspace': 'Adminator · Members & settings',
  'datatable': 'Adminator · Data Table',
  'google-maps': 'Adminator · Google Maps',
  'vector-maps': 'Adminator · Vector Maps',
  'blank': 'Adminator · Page starter',
  'signin': 'Adminator · Sign In',
  'signup': 'Adminator · Sign Up',
  '404': 'Adminator · 404',
  '500': 'Adminator · 500',
};

let minify = {
  collapseWhitespace: false,
  minifyCSS: false,
  minifyJS: false,
  removeComments: true,
  useShortDoctype: false,
};

if (manifest.MINIFY) {
  minify = {
    collapseWhitespace: true,
    minifyCSS: true,
    minifyJS: true,
    removeComments: true,
    useShortDoctype: true,
  };
}

// Link the extracted page stylesheet before first paint. The JS still loads
// through the mount checks, and webpack reuses the existing stylesheet link.
const pageStyles = {
  index: 'dashboard-tasks',
  sales: 'sales-report',
  theme: 'theme-customizer',
  billing: 'billing',
  projects: 'projects',
  usage: 'ai-usage',
  automations: 'automations',
  analyst: 'sales-analyst',
  email: 'mail-inbox',
  compose: 'mail-compose',
  calendar: 'calendar-page',
  chat: 'team-chat',
  charts: 'chart-explorer',
  forms: 'profile-form',
  ui: 'ui-elements',
  buttons: 'button-playground',
  'basic-table': 'basic-table',
  workspace: 'workspace',
  datatable: 'member-directory',
  'google-maps': 'office-map',
  'vector-maps': 'vector-explorer',
  blank: 'page-starter',
  signin: 'auth-forms',
  signup: 'auth-forms',
};

const linkPageStyles = {
  apply(compiler) {
    compiler.hooks.compilation.tap('PageStyles', compilation => {
      const hooks = HtmlWebpackPlugin.getHooks(compilation);
      hooks.beforeAssetTagGeneration.tap('PageStyles', data => {
        const name = pageStyles[path.basename(data.outputName, '.html')];
        if (!name) return data;
        const chunk = compilation.namedChunks.get(name);
        const stylesheet = [...(chunk?.files ?? [])].find(file => file.endsWith('.css'));
        if (!stylesheet) throw new Error(`Missing page styles for ${data.outputName}`);
        data.assets.css.push(data.assets.publicPath + stylesheet);
        return data;
      });
    });
  },
};

module.exports = Object.keys(titles).map(title => {
  return new HtmlWebpackPlugin({
    template: path.join(manifest.paths.src, `${title}.html`),
    path: manifest.paths.build,
    filename: `${title}.html`,
    chunks: ['runtime', '2026'],
    inject: true,
    minify,
  });
});

if (manifest.IS_PRODUCTION) module.exports.push(linkPageStyles);
