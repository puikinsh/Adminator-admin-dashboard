// Resolve only the credentials for the selected WordPress installation.
export function wordpressAuth(base, env = process.env) {
  let prefix;
  if (base === 'https://adminlte.io') prefix = 'ADMINLTE_WP_API';
  else if (base === 'https://colorlib.com/wp') prefix = 'WP_API';
  else throw new Error('Unknown WordPress site');

  const user = env[`${prefix}_USER`]?.trim();
  const password = env[`${prefix}_PASSWORD`]?.trim();
  if (!user || !password) {
    throw new Error(`Set ${prefix}_USER and ${prefix}_PASSWORD for ${base} before running this script.`);
  }

  return `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`;
}
