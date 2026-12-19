import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { encrypt, decrypt } from './crypto.js';

const users = new Map();
const listings = new Map();
const orders = new Map();
const walletLocks = new Map();

const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();

function publicUser(user) {
  return user && {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: decrypt(user.phoneEncrypted),
    role: user.role,
    walletBalanceXaf: user.walletBalanceXaf,
    createdAt: user.createdAt
  };
}

function publicListing(listing) {
  const seller = users.get(listing.sellerId);
  return {
    id: listing.id,
    sellerId: listing.sellerId,
    sellerName: seller?.name || 'Campus seller',
    title: listing.title,
    description: listing.description,
    category: listing.category,
    priceXaf: listing.priceXaf,
    stock: listing.stock,
    status: listing.status,
    createdAt: listing.createdAt
  };
}

function publicOrder(order) {
  const listing = listings.get(order.listingId);
  return {
    id: order.id,
    listingId: order.listingId,
    listingTitle: listing?.title || 'Listing removed',
    buyerId: order.buyerId,
    quantity: order.quantity,
    amountXaf: order.amountXaf,
    status: order.status,
    createdAt: order.createdAt,
    paidAt: order.paidAt || null
  };
}

export function resetStore() {
  users.clear(); listings.clear(); orders.clear(); walletLocks.clear();
  const passwordHash = bcrypt.hashSync('CampusDemo!2026', 12);
  const student = { id: id(), name: 'Aïcha N.', email: 'student@campus.cm', phoneEncrypted: encrypt('+237 690 000 001'), passwordHash, role: 'student', walletBalanceXaf: 120000, createdAt: now() };
  const seller = { id: id(), name: 'Marius T.', email: 'seller@campus.cm', phoneEncrypted: encrypt('+237 690 000 002'), passwordHash, role: 'seller', walletBalanceXaf: 35000, createdAt: now() };
  const admin = { id: id(), name: 'Campus Admin', email: 'admin@campus.cm', phoneEncrypted: encrypt('+237 690 000 003'), passwordHash, role: 'admin', walletBalanceXaf: 0, createdAt: now() };
  [student, seller, admin].forEach((user) => users.set(user.id, user));
  const seed = [
    ['Graphing calculator', 'TI-84 style calculator in excellent condition.', 'Study tools', 28000, 3, seller.id],
    ['Bambili study desk', 'Compact desk, easy to carry between residences.', 'Furniture', 45000, 1, seller.id],
    ['Organic chemistry notes', 'Clean, annotated notes for first-year revision.', 'Books', 5000, 8, admin.id],
    ['Laptop sleeve 15 inch', 'Water-resistant sleeve with a soft inner lining.', 'Accessories', 12000, 5, seller.id]
  ];
  seed.forEach(([title, description, category, priceXaf, stock, sellerId]) => {
    const listing = { id: id(), sellerId, title, description, category, priceXaf, stock, status: 'active', createdAt: now() };
    listings.set(listing.id, listing);
  });
}

resetStore();

export function findUserByEmail(email) { return [...users.values()].find((user) => user.email === email.toLowerCase()) || null; }
export function findUserById(userId) { return users.get(userId) || null; }
export function verifyPassword(user, password) { return Boolean(user && bcrypt.compareSync(password, user.passwordHash)); }
export function createUser({ name, email, password, phone }) {
  if (findUserByEmail(email)) return null;
  const user = { id: id(), name, email: email.toLowerCase(), phoneEncrypted: encrypt(phone), passwordHash: bcrypt.hashSync(password, 12), role: 'student', walletBalanceXaf: 0, createdAt: now() };
  users.set(user.id, user);
  return user;
}
export function updateUser(userId, changes) {
  const user = users.get(userId);
  if (!user) return null;
  if (changes.name !== undefined) user.name = changes.name;
  if (changes.phone !== undefined) user.phoneEncrypted = encrypt(changes.phone);
  return user;
}
export function userResource(user) { return publicUser(user); }
export function allListings({ q = '', category = '', page = 1, perPage = 12 }) {
  const query = q.trim().toLowerCase();
  const filtered = [...listings.values()].filter((listing) => listing.status === 'active')
    .filter((listing) => !category || listing.category === category)
    .filter((listing) => !query || `${listing.title} ${listing.description}`.toLowerCase().includes(query));
  const total = filtered.length;
  const start = (page - 1) * perPage;
  return { data: filtered.slice(start, start + perPage).map(publicListing), total, page, perPage, lastPage: Math.max(1, Math.ceil(total / perPage)) };
}
export function categories() { return [...new Set([...listings.values()].map((listing) => listing.category))].sort(); }
export function findListing(listingId) { return listings.get(listingId) || null; }
export function listingResource(listing) { return publicListing(listing); }
export function createListing({ sellerId, title, description, category, priceXaf, stock }) {
  const listing = { id: id(), sellerId, title, description, category, priceXaf, stock, status: 'active', createdAt: now() };
  listings.set(listing.id, listing);
  return listing;
}
export function deleteListing(listingId) { return listings.delete(listingId); }
export function createOrder({ buyerId, listingId, quantity }) {
  const listing = listings.get(listingId);
  if (!listing || listing.status !== 'active' || listing.stock < quantity) return null;
  const order = { id: id(), buyerId, listingId, quantity, amountXaf: listing.priceXaf * quantity, status: 'pending', createdAt: now(), paidAt: null };
  orders.set(order.id, order);
  return order;
}
export function findOrder(orderId) { return orders.get(orderId) || null; }
export function orderResource(order) { return publicOrder(order); }
export function ordersForBuyer(buyerId) { return [...orders.values()].filter((order) => order.buyerId === buyerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(publicOrder); }

export async function withWalletLock(userId, callback) {
  const previous = walletLocks.get(userId) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => { release = resolve; });
  walletLocks.set(userId, previous.then(() => current));
  await previous;
  try { return await callback(); } finally {
    release();
    if (walletLocks.get(userId) === current) walletLocks.delete(userId);
  }
}

export function payOrder(orderId, buyerId) {
  const order = orders.get(orderId);
  const buyer = users.get(buyerId);
  const listing = order && listings.get(order.listingId);
  if (!order || !buyer || order.buyerId !== buyerId || order.status !== 'pending' || !listing || listing.stock < order.quantity) return { ok: false, reason: 'invalid' };
  if (buyer.walletBalanceXaf < order.amountXaf) return { ok: false, reason: 'insufficient_funds' };
  buyer.walletBalanceXaf -= order.amountXaf;
  listing.stock -= order.quantity;
  order.status = 'paid';
  order.paidAt = now();
  return { ok: true, order, buyer };
}
