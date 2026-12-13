const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const secret = randomBytes(32).toString('hex');
Object.assign(process.env, {
    JWT_SECRET: secret, BOOKS_SHEET_ID: 'test-books', USERS_SHEET_ID: 'test-users',
    GOOGLE_SHEET_CREDENTIALS: 'unused-test-credentials.json',
});
let users, rows, writes, failReads;
const values = {
    async get({ spreadsheetId }) {
        if (failReads) throw new Error('private credential path and spreadsheet details');
        return { data: { values: spreadsheetId === 'test-users' ? users : rows } };
    },
    async append({ resource }) { users = [...(users || []), ...resource.values]; },
    async update(request) {
        writes.push(request);
        const row = Number(request.range.match(/F(\d+)$/)[1]) - 2;
        rows[row][5] = request.resource.values[0][0];
    },
};
// Replace only the external Sheets transport; exercise the real service and HTTP routes.
require.cache[require.resolve('googleapis')] = { exports: { google: {
    auth: { GoogleAuth: class {} }, sheets: () => ({ spreadsheets: { values } }),
} } };
const app = require('../server');
let server, base;
before(async () => {
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
beforeEach(async () => {
    users = [['alice', await bcrypt.hash('password123', 4), 'alice@example.test', 'Alice']];
    rows = [['first', 'First', 'Author', 'Genre', '2024', '{}'],
        ['second', 'Second', 'Author', 'Genre', '2025', '{"bob":"Keep this"}']];
    writes = [];
    failReads = false;
});
async function request(url, method = 'GET', body, token) {
    const response = await fetch(base + url, { method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie') };
}
const signed = (payload = { username: 'alice' }, options = {}) =>
    jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn: '1h', ...options });

test('startup rejects missing, placeholder and malformed JWT secrets without printing values', () => {
    for (const value of ['', 'your_jwt_secret', 'default_secret', 'a'.repeat(64), 'not-hex'.repeat(10)]) {
        const result = spawnSync(process.execPath, ['-e', "require('./server')"], {
            cwd: path.join(__dirname, '..'), encoding: 'utf8', env: { ...process.env, JWT_SECRET: value },
        });
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /JWT_SECRET must be/);
        if (value) assert.ok(!result.stderr.includes(value));
    }
});
test('startup requires each Sheets setting and loads valid config from any working directory', () => {
    for (const name of ['BOOKS_SHEET_ID', 'USERS_SHEET_ID', 'GOOGLE_SHEET_CREDENTIALS']) {
        const result = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(path.resolve(__dirname, '../config'))})`], {
            encoding: 'utf8', env: { ...process.env, [name]: '' },
        });
        assert.notEqual(result.status, 0);
        assert.ok(result.stderr.includes(`${name} is required`));
    }
    const result = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(path.resolve(__dirname, '../config'))})`], {
        encoding: 'utf8', env: process.env,
    });
    assert.equal(result.status, 0, result.stderr);
});
test('login signs an expiring HS256 token and does not set a session cookie', async () => {
    const result = await request('/auth/login', 'POST', { username: 'alice', password: 'password123' });
    assert.equal(result.status, 200);
    const payload = jwt.verify(result.body.token, secret, { algorithms: ['HS256'] });
    assert.equal(payload.username, 'alice');
    assert.equal(payload.exp - payload.iat, 3600);
    assert.equal(result.cookie, null);
    assert.equal((await request('/auth/login', 'POST', { username: 'alice', password: 'wrongpassword' })).status, 401);
});
for (const url of ['/auth/register', '/api/register']) {
    test(`${url} stores a hash and newly registered users can log in immediately`, async () => {
        await request('/auth/login', 'POST', { username: 'alice', password: 'password123' });
        const data = { username: 'new-reader', password: 'newpassword', email: 'new@example.test', fullName: 'New Reader' };
        assert.equal((await request(url, 'POST', data)).status, 201);
        assert.notEqual(users[1][1], data.password);
        assert.equal(await bcrypt.compare(data.password, users[1][1]), true);
        assert.equal((await request('/auth/login', 'POST', data)).status, 200);
        assert.equal((await request(url, 'POST', data)).status, 400);
        assert.equal((await request(url, 'POST', { username: 'incomplete', password: 'password123' })).status, 400);
    });
}
test('credential validation rejects objects, invalid names and oversized UTF-8 passwords', async () => {
    for (const username of [{ bad: true }, 'has space']) {
        assert.equal((await request('/auth/register', 'POST', { username, password: 'password123', email: 'a@b.test', fullName: 'Name' })).status, 400);
    }
    for (const password of [{ bad: true }, 'short', 'é'.repeat(37)]) {
        assert.equal((await request('/auth/login', 'POST', { username: 'alice', password })).status, 400);
    }
    assert.equal((await request('/auth/login', 'POST', null)).status, 400);
});
for (const [name, token] of [
    ['missing', undefined], ['malformed', 'not-a-token'],
    ['old fallback secret', jwt.sign({ username: 'alice' }, 'your_jwt_secret', { expiresIn: '1h' })],
    ['rotated secret', jwt.sign({ username: 'alice' }, randomBytes(32).toString('hex'), { expiresIn: '1h' })],
    ['expired', signed({ username: 'alice' }, { expiresIn: -1 })],
    ['wrong algorithm', signed({ username: 'alice' }, { algorithm: 'HS384' })],
    ['missing identity', signed({ role: 'admin' })],
    ['missing expiry', jwt.sign({ username: 'alice' }, secret)],
]) {
    test(`review writes reject ${name} tokens before accessing storage`, async () => {
        failReads = true;
        for (const method of ['PUT', 'DELETE']) {
            assert.equal((await request('/auth/review/second', method, method === 'PUT' ? { review: 'No write' } : undefined, token)).status, 401);
        }
        assert.equal(writes.length, 0);
    });
}
test('valid token writes the correct row, preserves other users and deletes only its own review', async () => {
    const token = `Bearer ${signed()}`;
    assert.equal((await request('/auth/review/second', 'PUT', { review: 'My review' }, token)).status, 200);
    assert.equal(writes[0].range, 'booksdb!F3');
    assert.equal(writes[0].valueInputOption, 'RAW');
    assert.deepEqual(JSON.parse(rows[1][5]), { bob: 'Keep this', alice: 'My review' });
    assert.equal((await request('/auth/review/second', 'DELETE', undefined, signed())).status, 200);
    assert.deepEqual(JSON.parse(rows[1][5]), { bob: 'Keep this' });
    assert.equal((await request('/auth/review/second', 'DELETE', undefined, token)).status, 404);
    assert.equal((await request('/auth/review/missing', 'PUT', { review: 'A review' }, token)).status, 404);
});
test('prototype-shaped usernames remain ordinary review keys', async () => {
    const token = signed({ username: '__proto__' });
    assert.equal((await request('/auth/review/second', 'PUT', { review: 'Safe text' }, token)).status, 200);
    assert.equal(Object.hasOwn(JSON.parse(rows[1][5]), '__proto__'), true);
    assert.equal((await request('/auth/review/second', 'DELETE', undefined, token)).status, 200);
    assert.equal(Object.hasOwn(JSON.parse(rows[1][5]), '__proto__'), false);
});
test('invalid reviews and request sizes cannot write storage', async () => {
    for (const review of ['', {}, 'x'.repeat(10001)]) {
        assert.equal((await request('/auth/review/second', 'PUT', { review }, signed())).status, 400);
    }
    assert.equal((await request('/auth/review/second', 'PUT', { review: 'x'.repeat(40000) }, signed())).status, 413);
    assert.equal(writes.length, 0);
});
test('storage failures return safe 500 errors rather than authentication failures or sensitive details', async () => {
    failReads = true;
    for (const [url, method, body, token] of [
        ['/auth/login', 'POST', { username: 'alice', password: 'password123' }],
        ['/auth/register', 'POST', { username: 'new', password: 'password123', email: 'a@b.test', fullName: 'New' }],
        ['/auth/review/second', 'PUT', { review: 'Text' }, signed()],
        ['/auth/review/second', 'DELETE', undefined, signed()],
        ['/api/books', 'GET'],
    ]) {
        const result = await request(url, method, body, token);
        assert.equal(result.status, 500);
        assert.ok(!JSON.stringify(result.body).includes('private'));
    }
});
test('empty Sheets tabs behave as empty data and allow first registration', async () => {
    users = undefined;
    rows = undefined;
    assert.deepEqual((await request('/api/books')).body, []);
    assert.equal((await request('/auth/login', 'POST', { username: 'alice', password: 'password123' })).status, 401);
    assert.equal((await request('/auth/register', 'POST', { username: 'first-reader', password: 'password123', email: 'first@example.test', fullName: 'First' })).status, 201);
});
