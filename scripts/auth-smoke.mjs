import assert from 'node:assert/strict';

const name = 'Avery & Lane';
const email = 'avery@example.invalid';
const workspace = 'preview-studio';
const password = 'Lanterns-for-the-demo-43';

function ready(page, mode) {
  return page.locator(`[data-auth-page="${mode}"][data-ready="true"]`).waitFor();
}

async function register(page, address = email, slug = workspace) {
  await page.getByLabel('Full name', { exact: true }).fill(name);
  await page.getByLabel('Email', { exact: true }).fill(address);
  await page.getByLabel('Workspace slug', { exact: true }).fill(slug);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
}

async function openAccountMenu(page) {
  await page.waitForURL('**/index.html');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('navigation', { name: 'Account links' }).waitFor();
}

async function checkIdentity(page) {
  await openAccountMenu(page);
  assert.equal((await page.locator('[data-account-name]').innerText()).trim(), name);
  assert((await page.locator('[data-account-workspace]').innerText()).includes(workspace));
}

async function checkStoredAccount(page) {
  const record = await page.evaluate(async address => {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open('adminator-demo-accounts-v1');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const get = db.transaction('accounts').objectStore('accounts').get(address);
        get.onsuccess = () => resolve({
          email: get.result.email,
          saltBytes: get.result.salt.byteLength,
          verifierBytes: get.result.verifier.byteLength,
          stored: JSON.stringify(get.result),
        });
        get.onerror = () => reject(get.error);
      });
    } finally {
      db.close();
    }
  }, email);
  assert.equal(record.email, email);
  assert.equal(record.saltBytes, 16);
  assert.equal(record.verifierBytes, 32);
  assert(!record.stored.includes(password));
}

export async function checkGuestLink(page) {
  await ready(page, 'signin');
  await page.getByRole('link', { name: 'Explore dashboard' }).click();
  await openAccountMenu(page);
  assert.equal(await page.locator('[data-auth-signout]:visible').count(), 0);
}

export async function checkAuthFlow(page, base) {
  const unexpectedRequests = [];
  const checkRequest = request => {
    const url = decodeURI(request.url()).toLowerCase();
    if (request.method() !== 'GET' || request.postData() ||
        [password, email, encodeURIComponent(email)].some(value => url.includes(value.toLowerCase()))) {
      unexpectedRequests.push(request.resourceType());
    }
  };
  page.context().on('request', checkRequest);
  const peer = await page.context().newPage();
  try {
    await ready(page, 'signup');
    const signup = page.getByRole('button', { name: 'Create account', exact: true });
    await signup.click();
    assert.equal(await page.getByLabel('Full name', { exact: true }).getAttribute('aria-invalid'), 'true');
    await page.getByLabel('Password', { exact: true }).fill('short');
    assert.equal(await page.getByRole('progressbar', { name: 'Password minimum length' }).getAttribute('value'), '5');
    await register(page, email, 'Invalid slug!');
    assert.equal(await page.getByLabel('Workspace slug', { exact: true }).getAttribute('aria-invalid'), 'true');
    await page.getByRole('button', { name: 'Show password' }).click();
    assert.equal(await page.getByLabel('Password', { exact: true }).getAttribute('type'), 'text');
    await page.getByRole('button', { name: 'Hide password' }).click();
    assert.equal(await page.getByLabel('Password', { exact: true }).getAttribute('type'), 'password');

    await register(page);
    await ready(page, 'signin');
    await page.getByText(/account created/i).first().waitFor();
    assert.equal(await page.getByLabel('Email', { exact: true }).inputValue(), email);
    await checkStoredAccount(page);

    await peer.goto(`${base}/signup.html`);
    await ready(peer, 'signup');
    await register(peer, email.toUpperCase(), 'another-studio');
    await peer.getByText(/already uses this email/i).waitFor();
    await register(peer, 'second@example.invalid', workspace);
    await peer.getByText(/workspace name is already in use/i).waitFor();

    const passwordInput = page.getByLabel('Password', { exact: true });
    const signIn = page.getByRole('button', { name: 'Sign in', exact: true });
    const remember = page.getByRole('checkbox', { name: /keep me signed in/i });
    assert.equal(await remember.isChecked(), false);
    await page.getByLabel('Email', { exact: true }).fill(email.toUpperCase());
    await passwordInput.fill('incorrect-demo-password');
    await signIn.click();
    await page.getByText(/email or password is incorrect/i).waitFor();
    await passwordInput.fill(password);
    await signIn.click();
    await checkIdentity(page);
    await page.reload();
    await checkIdentity(page);
    await peer.goto(`${base}/index.html`);
    await openAccountMenu(peer);
    assert.equal(await peer.locator('[data-auth-signout]:visible').count(), 0, 'Default sign-in belongs to this tab');

    await page.locator('[data-auth-signout]').click();
    await ready(page, 'signin');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await passwordInput.fill(password);
    await remember.check();
    await signIn.click();
    await checkIdentity(page);
    const lifetime = await page.evaluate(() => JSON.parse(localStorage.getItem('adminator-demo-session-v1')).expiresAt - Date.now());
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    assert(lifetime > thirtyDays - 60000 && lifetime <= thirtyDays, 'Remembered sessions last 30 days');
    await peer.reload();
    await checkIdentity(peer);
    await peer.locator('[data-auth-signout]').click();
    await ready(peer, 'signin');
    await page.locator('[data-account-name]').filter({ hasText: 'Guest preview' }).waitFor({ state: 'attached' });
    await page.reload();
    await openAccountMenu(page);
    assert.equal(await page.locator('[data-auth-signout]:visible').count(), 0, 'Signing out clears the remembered session');
    assert.deepEqual(unexpectedRequests, [], 'Form values must stay in the browser');
  } finally {
    await peer.close();
    page.context().off('request', checkRequest);
  }
}
