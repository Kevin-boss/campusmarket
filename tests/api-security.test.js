import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../server/index.js';
import { resetStore, findUserByEmail } from '../server/data.js';

let student;
let seller;
let csrf;

async function token(agent) {
  const response = await agent.get('/api/v1/auth/csrf').expect(200);
  return response.body.csrfToken;
}
async function login(agent, email) {
  const tokenValue = await token(agent);
  await agent.post('/api/v1/auth/login').set('X-CSRF-Token', tokenValue).send({ email, password: 'CampusDemo!2026' }).expect(200);
  return tokenValue;
}

beforeEach(async () => {
  resetStore();
  student = request.agent(app);
  seller = request.agent(app);
  csrf = await login(student, 'student@campus.cm');
  await login(seller, 'seller@campus.cm');
});
after(() => process.exitCode = 0);

test('wrong credentials use one generic message', async () => {
  const agent = request.agent(app); const tokenValue = await token(agent);
  const response = await agent.post('/api/v1/auth/login').set('X-CSRF-Token', tokenValue).send({ email: 'student@campus.cm', password: 'wrong-password' }).expect(401);
  assert.equal(response.body.message, 'The email or password is incorrect.');
});

test('state changes without CSRF are rejected', async () => {
  await student.patch('/api/v1/me').send({ name: 'Changed' }).expect(403);
});

test('unknown role field is rejected and cannot elevate a student', async () => {
  const response = await student.patch('/api/v1/me').set('X-CSRF-Token', csrf).send({ name: 'Aïcha', role: 'admin' }).expect(422);
  assert.match(response.body.message, /invalid/i);
  const me = await student.get('/api/v1/auth/me').expect(200);
  assert.equal(me.body.data.role, 'student');
});

test('student cannot create a seller listing', async () => {
  await student.post('/api/v1/listings').set('X-CSRF-Token', csrf).send({ title: 'Nope', description: 'Nope', category: 'Books', priceXaf: 500, stock: 1 }).expect(403);
});

test('seller creates a listing without trusting a client sellerId or status', async () => {
  const tokenValue = await token(seller);
  const response = await seller.post('/api/v1/listings').set('X-CSRF-Token', tokenValue).send({ title: 'Secure notebook', description: 'A5 notebook', category: 'Study tools', priceXaf: 1200, stock: 2, sellerId: 'not-the-seller', status: 'paid' }).expect(422);
  assert.equal(response.body.message, 'The submitted data is invalid.');
});

test('object access is scoped to the buyer', async () => {
  const listings = await student.get('/api/v1/listings').expect(200);
  const order = await student.post('/api/v1/orders').set('X-CSRF-Token', csrf).send({ listingId: listings.body.data[0].id, quantity: 1 }).expect(201);
  await seller.get(`/api/v1/orders/${order.body.data.id}`).expect(404);
  const sellerToken = await token(seller);
  await seller.post(`/api/v1/orders/${order.body.data.id}/pay`).set('X-CSRF-Token', sellerToken).expect(404);
});

test('server computes order amount and pagination is capped', async () => {
  const listings = await student.get('/api/v1/listings?per_page=100000').expect(200);
  assert.ok(listings.body.meta.perPage <= 50);
  const order = await student.post('/api/v1/orders').set('X-CSRF-Token', csrf).send({ listingId: listings.body.data[0].id, quantity: 2 }).expect(201);
  assert.equal(order.body.data.amountXaf, listings.body.data[0].priceXaf * 2);
});

test('insufficient wallet funds never creates a paid order or negative balance', async () => {
  const listings = await student.get('/api/v1/listings').expect(200);
  findUserByEmail('student@campus.cm').walletBalanceXaf = 1;
  const order = await student.post('/api/v1/orders').set('X-CSRF-Token', csrf).send({ listingId: listings.body.data[0].id, quantity: 1 }).expect(201);
  const payment = await student.post(`/api/v1/orders/${order.body.data.id}/pay`).set('X-CSRF-Token', csrf).expect(422);
  assert.equal(payment.body.message, 'Your wallet does not have enough XAF for this order.');
  const me = await student.get('/api/v1/auth/me').expect(200);
  assert.equal(me.body.data.walletBalanceXaf, 1);
});

test('SSRF preview requires the configured host allow-list', async () => {
  const response = await student.post('/api/v1/previews').set('X-CSRF-Token', csrf).send({ url: 'https://169.254.169.254/latest/meta-data/' }).expect(422);
  assert.equal(response.body.message, 'That preview host is not allowed.');
});
