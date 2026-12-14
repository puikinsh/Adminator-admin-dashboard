import fs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createTemplatePage, validatePageOptions } from '../src/assets/scripts/2026/page-templates.mjs';

const script = fileURLToPath(import.meta.url);
const help = `npm run create:page -- <slug> [options]

  --template  orders (default), members or tasks
  --source    workspace (default) or http
  --role      manager (default) or viewer
  --title     Page title, derived from the slug when omitted
  -h, --help  Print this guide

Example
  npm run create:page -- team-health --template members --title "Team health" --source http --role viewer`;

function openNew(path, conflict) {
  try {
    return fs.openSync(path, 'wx');
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error(conflict, { cause: error });
    throw error;
  }
}

function readManifest(path) {
  let pages;
  try {
    pages = JSON.parse(fs.readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Could not read src/custom-pages.json. ${error.message}`, { cause: error });
  }
  if (!Array.isArray(pages) || pages.some(page => typeof page?.key !== 'string')) {
    throw new Error('Expected an array of page entries in src/custom-pages.json.');
  }
  return pages;
}

function register(directory, options) {
  const { slug, title, resource } = options;
  const html = createTemplatePage(options);
  const target = join(directory, `${slug}.html`);
  const manifest = join(directory, 'custom-pages.json');
  const pending = `${manifest}.tmp`;
  // Reserve the manifest before reading it so two generators cannot lose an entry.
  const lock = openNew(pending, 'Another page generator is running or src/custom-pages.json.tmp already exists.');
  let created = false;
  try {
    try {
      const pages = readManifest(manifest);
      if (pages.some(page => page.key === slug)) throw new Error(`The page "${slug}" is already registered.`);
      pages.push({ key: slug, text: title, resource });
      fs.writeFileSync(lock, `${JSON.stringify(pages, null, 2)}\n`);
    } finally {
      fs.closeSync(lock);
    }
    const page = openNew(target, `src/${slug}.html already exists. Choose a different slug.`);
    created = true;
    try {
      fs.writeFileSync(page, html);
    } finally {
      fs.closeSync(page);
    }
    fs.renameSync(pending, manifest);
  } catch (error) {
    if (created) fs.unlinkSync(target);
    fs.unlinkSync(pending);
    throw error;
  }
}

export function createPage(args, directory = resolve(dirname(script), '../src')) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      template: { type: 'string', default: 'orders' },
      source: { type: 'string', default: 'workspace' },
      role: { type: 'string', default: 'manager' },
      title: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return help;
  if (positionals.length !== 1) throw new Error(`Provide one page slug.\n\n${help}`);
  const [slug] = positionals;
  const title = values.title ?? slug.replaceAll('-', ' ').replace(/^./, char => char.toUpperCase());
  const options = validatePageOptions({ slug, title, resource: values.template, source: values.source, role: values.role });
  register(directory, options);
  return `Created src/${options.slug}.html and registered it in src/custom-pages.json.\nStart or restart the dev server with npm start to view /${options.slug}.html or run npm run build.`;
}

if (process.argv[1] && resolve(process.argv[1]) === script) {
  try {
    console.log(createPage(process.argv.slice(2)));
  } catch (error) {
    console.error(`Could not create page. ${error.message}`);
    process.exitCode = 1;
  }
}
