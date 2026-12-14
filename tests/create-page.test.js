import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPage } from '../scripts/create-page.mjs';
import { createTemplatePage } from '../src/assets/scripts/2026/page-templates.mjs';

let temp;
let src;
const run = (...args) => createPage(args, src);
const file = name => join(src, name);
const read = name => fs.readFileSync(file(name), 'utf8');
const registry = 'custom-pages.json';

beforeEach(() => {
  temp = fs.mkdtempSync(join(tmpdir(), 'adminator-page-'));
  src = join(temp, 'src');
  fs.mkdirSync(src);
  fs.writeFileSync(file(registry), '[]\n');
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(temp, { recursive: true, force: true });
});

describe('create:page', () => {
  it('generates the same source as the browser and adds entries in creation order', () => {
    expect(run('monthly-sales')).toContain('src/monthly-sales.html');
    const sales = { slug: 'monthly-sales', title: 'Monthly sales', resource: 'orders', source: 'workspace', role: 'manager' };
    expect(read('monthly-sales.html')).toBe(createTemplatePage(sales));

    const title = 'Team & support';
    run('team-health', '--title', title, '--template', 'members', '--source', 'http', '--role', 'viewer');
    expect(read('team-health.html')).toBe(createTemplatePage({
      slug: 'team-health', title, resource: 'members', source: 'http', role: 'viewer',
    }));
    expect(JSON.parse(read(registry))).toEqual([
      { key: 'monthly-sales', text: 'Monthly sales', resource: 'orders' },
      { key: 'team-health', text: title, resource: 'members' },
    ]);
  });

  it('shows help and rejects bad arguments before creating any files', () => {
    expect(run('--help')).toContain('npm run create:page');
    for (const args of [
      [], ['one', 'two'], ['../escape'], ['a/b'], ['pro'], ['dashboard'], ['team', '--unknown'],
      ['team', '--source', 'ftp'], ['team', '--template', 'customers'], ['team', '--role', 'owner'],
    ]) expect(() => run(...args)).toThrow();
    expect(fs.readdirSync(temp)).toEqual(['src']);
    expect(fs.readdirSync(src)).toEqual([registry]);
    expect(read(registry)).toBe('[]\n');
  });

  it('never replaces an existing page or duplicates a registered slug', () => {
    fs.writeFileSync(file('billing.html'), 'existing');
    expect(() => run('billing')).toThrow();
    expect(read('billing.html')).toBe('existing');
    expect(read(registry)).toBe('[]\n');
    run('team-board', '--template', 'tasks');
    const saved = read(registry);
    fs.unlinkSync(file('team-board.html'));
    expect(() => run('team-board')).toThrow(/already registered/);
    expect(read(registry)).toBe(saved);
    expect(fs.existsSync(file('team-board.html'))).toBe(false);
  });

  it('refuses to modify invalid or busy manifests', () => {
    fs.writeFileSync(file(registry), '{}');
    expect(() => run('summary')).toThrow(/custom-pages.json/);
    expect(read(registry)).toBe('{}');
    expect(fs.readdirSync(src)).toEqual([registry]);
    fs.writeFileSync(file(`${registry}.tmp`), 'reserved');
    expect(() => run('summary')).toThrow(/already exists/);
    expect(read(`${registry}.tmp`)).toBe('reserved');
    expect(fs.existsSync(file('summary.html'))).toBe(false);
  });

  it('rolls back its HTML if the manifest cannot be published', () => {
    vi.spyOn(fs, 'renameSync').mockImplementationOnce(() => { throw new Error('Permission denied'); });
    expect(() => run('summary')).toThrow('Permission denied');
    expect(read(registry)).toBe('[]\n');
    expect(fs.readdirSync(src)).toEqual([registry]);
  });
});
