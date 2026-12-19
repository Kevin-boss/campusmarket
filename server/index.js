import 'node:process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { requestId, securityHeaders, corsPolicy, publicLimiter, apiLimiter, loginLimiter, safeLogger, compression } from './security.js';
import { createSession, currentUser, destroySession, issueCsrf, requireAuth, requireCsrf, requireRole, rotateSession } from './auth.js';
import { createUser, verifyPassword, findUserByEmail, userResource, updateUser, allListings, categories, findListing, listingResource, createListing, deleteListing, createOrder, findOrder, orderResource, ordersForBuyer, withWalletLock, payOrder } from './data.js';
import { parse, registerSchema, loginSchema, profileSchema, listingSchema, orderSchema, idSchema, listingQuerySchema, previewSchema, isAllowedPreviewHost } from './validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);

app.use(requestId);
app.use(securityHeaders);
app.use(corsPolicy);
app.use(compression());
app.use(express.json({ limit: '32kb', strict: true }));
app.use(cookieParser());
app.use(safeLogger());

const fail = (res, status, message, requestId) => res.status(status).json({ message, requestId });
const parsedOr422 = (schema, input, req, res) => {
  const result = parse(schema, input);
  if (result.error) { fail(res, 422, 'The submitted data is invalid.', req.id); return null; }
  return result.value;
};

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'campus-market-api', time: new Date().toISOString() }));
app.get('/docs/openapi.json', (_req, res) => {
  const openapi = fs.readFileSync(path.join(__dirname, '..', 'docs', 'openapi.json'), 'utf8');
  res.type('application/json').send(openapi);
});

const api = express.Router();
api.use(apiLimiter);
api.use(requireCsrf);

api.get('/auth/csrf', (req, res) => res.json({ csrfToken: issueCsrf(req, res) }));
api.post('/auth/register', (req, res) => {
  const value = parsedOr422(registerSchema, req.body, req, res); if (!value) return;
  if (findUserByEmail(value.email)) return fail(res, 422, 'An account with those details already exists.', req.id);
  const user = createUser(value);
  rotateSession(req, res, user.id);
  res.status(201).json({ data: userResource(user), message: 'Account created.' });
});
api.post('/auth/login', loginLimiter, (req, res) => {
  const value = parsedOr422(loginSchema, req.body, req, res); if (!value) return;
  const user = findUserByEmail(value.email);
  if (!user || !verifyPassword(user, value.password)) return fail(res, 401, 'The email or password is incorrect.', req.id);
  rotateSession(req, res, user.id);
  res.json({ data: userResource(user), message: 'Signed in.' });
});
api.post('/auth/logout', (req, res) => { destroySession(req, res); res.json({ message: 'Signed out.' }); });
api.get('/auth/me', (req, res) => {
  const user = currentUser(req);
  if (!user) return fail(res, 401, 'Authentication required.', req.id);
  res.json({ data: userResource(user) });
});

api.get('/listings', publicLimiter, (req, res) => {
  const value = parsedOr422(listingQuerySchema, req.query, req, res); if (!value) return;
  const result = allListings({ q: value.q, category: value.category, page: value.page, perPage: value.per_page });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, perPage: result.perPage, lastPage: result.lastPage, categories: categories() } });
});
api.get('/listings/:id', publicLimiter, (req, res) => {
  if (!idSchema.safeParse(req.params.id).success) return fail(res, 404, 'Listing not found.', req.id);
  const listing = findListing(req.params.id);
  if (!listing || listing.status !== 'active') return fail(res, 404, 'Listing not found.', req.id);
  res.json({ data: listingResource(listing) });
});
api.post('/listings', requireAuth, requireRole('seller', 'admin'), (req, res) => {
  const value = parsedOr422(listingSchema, req.body, req, res); if (!value) return;
  const listing = createListing({ ...value, sellerId: req.user.id });
  res.status(201).json({ data: listingResource(listing) });
});
api.delete('/listings/:id', requireAuth, (req, res) => {
  if (!idSchema.safeParse(req.params.id).success) return fail(res, 404, 'Listing not found.', req.id);
  const listing = findListing(req.params.id);
  if (!listing || (listing.sellerId !== req.user.id && req.user.role !== 'admin')) return fail(res, 404, 'Listing not found.', req.id);
  deleteListing(listing.id);
  res.status(204).send();
});

api.patch('/me', requireAuth, (req, res) => {
  const value = parsedOr422(profileSchema, req.body, req, res); if (!value) return;
  const user = updateUser(req.user.id, value);
  res.json({ data: userResource(user) });
});

api.get('/orders', requireAuth, (req, res) => res.json({ data: ordersForBuyer(req.user.id) }));
api.get('/orders/:id', requireAuth, (req, res) => {
  if (!idSchema.safeParse(req.params.id).success) return fail(res, 404, 'Order not found.', req.id);
  const order = findOrder(req.params.id);
  if (!order || order.buyerId !== req.user.id) return fail(res, 404, 'Order not found.', req.id);
  res.json({ data: orderResource(order) });
});
api.post('/orders', requireAuth, (req, res) => {
  const value = parsedOr422(orderSchema, req.body, req, res); if (!value) return;
  const listing = findListing(value.listingId);
  if (!listing || listing.status !== 'active' || listing.stock < value.quantity) return fail(res, 422, 'That listing is no longer available in the requested quantity.', req.id);
  const order = createOrder({ buyerId: req.user.id, ...value });
  if (!order) return fail(res, 422, 'That listing is no longer available in the requested quantity.', req.id);
  res.status(201).json({ data: orderResource(order) });
});
api.post('/orders/:id/pay', requireAuth, async (req, res) => {
  if (!idSchema.safeParse(req.params.id).success) return fail(res, 404, 'Order not found.', req.id);
  const order = findOrder(req.params.id);
  if (!order || order.buyerId !== req.user.id) return fail(res, 404, 'Order not found.', req.id);
  const result = await withWalletLock(req.user.id, async () => payOrder(order.id, req.user.id));
  if (!result.ok && result.reason === 'insufficient_funds') return fail(res, 422, 'Your wallet does not have enough XAF for this order.', req.id);
  if (!result.ok) return fail(res, 409, 'This order cannot be paid in its current state.', req.id);
  res.json({ data: { order: orderResource(result.order), user: userResource(result.buyer) }, message: 'Payment confirmed.' });
});

api.post('/previews', requireAuth, (req, res) => {
  const value = parsedOr422(previewSchema, req.body, req, res); if (!value) return;
  const url = new URL(value.url);
  if (!isAllowedPreviewHost(value.url)) return fail(res, 422, 'That preview host is not allowed.', req.id);
  // Deliberately no network request is made here. If enabled, use a fixed allow-list,
  // DNS/IP private-range checks, no redirects, a 5s timeout, and a 1 MB response cap.
  res.json({ data: { url: url.toString(), host: url.hostname, preview: 'External preview is allow-listed and ready for a bounded fetch.' } });
});

app.use('/api/v1', api);

const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(path.join(__dirname, '..', 'public'), { index: false, dotfiles: 'allow' }));
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: 'index.html', maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));
  app.get(/^(?!\/api\/|\/health$|\/docs\/).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use((req, res) => fail(res, 404, 'The requested resource was not found.', req.id));
app.use((error, req, res, _next) => {
  console.error(JSON.stringify({ event: 'request.error', requestId: req.id, name: error.name, message: error.message }));
  if (res.headersSent) return;
  const status = error.message === 'Origin not allowed' ? 403 : 500;
  return fail(res, status, status === 403 ? 'Origin is not allowed.' : 'An unexpected error occurred.', req.id);
});

if (process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => console.log(`Campus Market API listening on ${port}`));
}

export { app };
