import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import { detectImageType } from '../src/utils/imageType.js';
import { startApi } from './setup.js';

let api;
let alice;
let bob;

const sampleTrade = { ticker: 'ACME', date: '2025-01-15', trade_direction: 'long', entry: 10, exit: 12, volume: 5 };

async function request(method, url, { token, body } = {}) {
  const headers = {};
  if (token) headers['X-Authorization'] = token;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${api.baseUrl}${url}`, { method, headers, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : undefined };
}

async function register(name) {
  const res = await request('POST', '/users/register', {
    body: { email: `${name}@example.com`, username: name, password: 'test-password' },
  });
  assert.equal(res.status, 201);
  return res.body;
}

async function createTrade(user) {
  const res = await request('POST', '/data/trades', { token: user.accessToken, body: sampleTrade });
  assert.equal(res.status, 201);
  return res.body;
}

before(async () => {
  api = await startApi();
  alice = await register('alice');
  bob = await register('bob');
});

after(() => api?.stop());

test('config refuses a missing or public JWT_SECRET', async () => {
  const original = process.env.JWT_SECRET;
  // the query string gives a fresh copy of the module each time
  const load = (value, n) => {
    process.env.JWT_SECRET = value;
    return import(`../src/config.js?case=${n}`);
  };
  try {
    await assert.rejects(load('', 1), /JWT_SECRET is missing/);
    await assert.rejects(load('  ', 2), /JWT_SECRET is missing/);
    await assert.rejects(load('devsecret', 3), /JWT_SECRET is missing/);
    assert.equal((await load('some-own-value', 4)).JWT_SECRET, 'some-own-value');
  } finally {
    process.env.JWT_SECRET = original;
  }
});

test('login works with the right password only and never returns the hash', async () => {
  const ok = await request('POST', '/users/login', { body: { email: 'alice@example.com', password: 'test-password' } });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.accessToken);
  assert.equal('password' in ok.body, false);

  const bad = await request('POST', '/users/login', { body: { email: 'alice@example.com', password: 'wrong' } });
  assert.equal(bad.status, 401);
});

test('a token signed with the old public secret is rejected', async () => {
  const forged = jwt.sign({ _id: alice._id }, 'devsecret');
  const res = await request('POST', '/data/trades', { token: forged, body: sampleTrade });
  assert.equal(res.status, 401);
});

test('creating a trade needs a login', async () => {
  assert.equal((await request('POST', '/data/trades', { body: sampleTrade })).status, 401);
});

test('only the owner can edit or delete a trade', async () => {
  const trade = await createTrade(alice);
  const url = `/data/trades/${trade._id}`;

  assert.equal((await request('PUT', url, { token: bob.accessToken, body: { ticker: 'HACK' } })).status, 403);
  assert.equal((await request('DELETE', url, { token: bob.accessToken })).status, 403);
  assert.equal((await request('GET', url)).body.ticker, 'ACME');

  const edited = await request('PUT', url, { token: alice.accessToken, body: { ticker: 'ACME2' } });
  assert.equal(edited.body.ticker, 'ACME2');
  assert.equal((await request('DELETE', url, { token: alice.accessToken })).status, 204);
  assert.equal((await request('GET', url)).status, 404);
});

// Attachments

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function upload(tradeId, { user, content = PNG, name = 'chart.png', type = 'image/png' } = {}) {
  const form = new FormData();
  form.append('file', new Blob([content], { type }), name);
  const res = await fetch(`${api.baseUrl}/data/trades/${tradeId}/attachments`, {
    method: 'POST',
    headers: user ? { 'X-Authorization': user.accessToken } : {},
    body: form,
  });
  return { status: res.status, body: await res.json() };
}

// Every file and folder in the temporary directory, except the test database
const filesOnDisk = () => fs.readdirSync(api.tmpDir, { recursive: true }).map(String).filter((f) => !f.startsWith('test.db')).sort();

test('the owner can upload, read and delete a screenshot', async () => {
  const trade = await createTrade(alice);
  const created = await upload(trade._id, { user: alice });
  assert.equal(created.status, 201);
  assert.equal(created.body.mime, 'image/png');
  assert.equal(created.body.filename, 'chart.png');
  assert.match(created.body.url, new RegExp(`^/uploads/trades/${trade._id}/[0-9a-f-]+\\.png$`));

  const file = await fetch(api.baseUrl + created.body.url);
  assert.equal(file.status, 200);
  assert.equal(file.headers.get('content-type'), 'image/png');
  assert.equal(file.headers.get('x-content-type-options'), 'nosniff');
  assert.match(file.headers.get('content-security-policy'), /sandbox/);
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), PNG);

  const url = `/data/trades/${trade._id}/attachments/${created.body._id}`;
  assert.equal((await request('DELETE', url, { token: bob.accessToken })).status, 403);
  assert.equal((await request('DELETE', url, { token: alice.accessToken })).status, 204);
  assert.equal((await fetch(api.baseUrl + created.body.url)).status, 404);
});

test('the stored extension follows the content, not the client file name', async () => {
  const trade = await createTrade(alice);
  const res = await upload(trade._id, { user: alice, name: '../../evil.html', type: 'text/html' });
  assert.equal(res.status, 201);
  assert.equal(res.body.mime, 'image/png');
  assert.match(res.body.url, /\.png$/);
});

test('rejected uploads leave nothing on disk', async () => {
  const trade = await createTrade(alice);
  const before = filesOnDisk();

  const html = { content: '<script>alert(1)</script>', name: 'evil.html', type: 'image/png' };
  assert.equal((await upload(trade._id, { user: alice, ...html })).status, 400);
  assert.equal((await upload(trade._id, { user: alice, content: '' })).status, 400);
  assert.equal((await upload(trade._id, { user: alice, content: Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]) })).status, 413);
  assert.equal((await upload(trade._id)).status, 401);
  assert.equal((await upload(trade._id, { user: bob })).status, 403);
  assert.equal((await upload('missing', { user: alice })).status, 404);
  assert.equal((await upload('..%2F..%2Fescaped', { user: alice })).status, 404);
  assert.equal((await upload('..%5C..%5Cescaped', { user: alice })).status, 404);

  assert.deepEqual(filesOnDisk(), before);
});

test('image types are detected from the first bytes', () => {
  assert.equal(detectImageType(PNG).ext, '.png');
  assert.equal(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])).ext, '.jpg');
  assert.equal(detectImageType(Buffer.from('GIF89a..')).ext, '.gif');
  assert.equal(detectImageType(Buffer.from('RIFF1234WEBPVP8 ')).ext, '.webp');
  assert.equal(detectImageType(Buffer.from('RIFF1234WAVEfmt ')), null);
  assert.equal(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), null);
  assert.equal(detectImageType(Buffer.alloc(0)), null);
});
