import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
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
