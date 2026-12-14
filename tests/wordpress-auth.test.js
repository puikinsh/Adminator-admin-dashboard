import { describe, expect, it } from 'vitest';
import { wordpressAuth } from '../scripts/wordpress-auth.mjs';

describe('listing credentials', () => {
  const adminlte = 'https://adminlte.io';
  const colorlib = 'https://colorlib.com/wp';
  const env = {
    ADMINLTE_WP_API_USER: 'editor-a',
    ADMINLTE_WP_API_PASSWORD: 'example-a',
    WP_API_USER: 'editor-b',
    WP_API_PASSWORD: 'example-b',
  };

  it('uses the credentials for the selected site', () => {
    expect(wordpressAuth(adminlte, env)).toBe(`Basic ${btoa('editor-a:example-a')}`);
    expect(wordpressAuth(colorlib, env)).toBe(`Basic ${btoa('editor-b:example-b')}`);
  });

  it('rejects missing credentials without falling back to another site', () => {
    expect(() => wordpressAuth(adminlte, { ...env, ADMINLTE_WP_API_PASSWORD: ' ' })).toThrow('ADMINLTE_WP_API_PASSWORD');
    expect(() => wordpressAuth(colorlib, { ...env, WP_API_USER: undefined })).toThrow('WP_API_USER');
  });

  it('rejects unknown destinations', () => {
    expect(() => wordpressAuth('https://example.com', env)).toThrow('Unknown WordPress site');
  });
});
