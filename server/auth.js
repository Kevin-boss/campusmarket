import crypto from 'node:crypto';
import { safeEqual } from './crypto.js';
import { findUserById } from './data.js';

const sessions = new Map();
const csrfTokens = new Map();
const SESSION_TTL_MS = 1000 * 60 * 60 * 8;
const isProduction = process.env.NODE_ENV === 'production';
const cookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true' || isProduction,
  sameSite: process.env.COOKIE_SAMESITE || 'lax',
  path: '/',
  maxAge: SESSION_TTL_MS
};
const csrfCookieOptions = { ...cookieOptions, httpOnly: false, maxAge: SESSION_TTL_MS };

const token = () => crypto.randomBytes(32).toString('base64url');

export function issueCsrf(req, res) {
  const value = token();
  const sessionId = req.cookies?.cm_session;
  if (sessionId && sessions.has(sessionId)) csrfTokens.set(sessionId, value);
  res.cookie('cm_csrf', value, csrfCookieOptions);
  return value;
}

export function createSession(res, userId, csrfOverride = null) {
  const sessionId = token();
  const csrf = csrfOverride || token();
  sessions.set(sessionId, { userId, expiresAt: Date.now() + SESSION_TTL_MS });
  csrfTokens.set(sessionId, csrf);
  res.cookie('cm_session', sessionId, cookieOptions);
  res.cookie('cm_csrf', csrf, csrfCookieOptions);
  return csrf;
}

export function destroySession(req, res) {
  const sessionId = req.cookies?.cm_session;
  if (sessionId) { sessions.delete(sessionId); csrfTokens.delete(sessionId); }
  res.clearCookie('cm_session', { ...cookieOptions, maxAge: undefined });
  res.clearCookie('cm_csrf', { ...csrfCookieOptions, maxAge: undefined });
}

export function rotateSession(req, res, userId) {
  const csrf = req.cookies?.cm_csrf || null;
  destroySession(req, res);
  createSession(res, userId, csrf);
}

export function currentUser(req) {
  const sessionId = req.cookies?.cm_session;
  const session = sessionId && sessions.get(sessionId);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) { sessions.delete(sessionId); csrfTokens.delete(sessionId); return null; }
  return findUserById(session.userId);
}

export function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ message: 'Authentication required.', requestId: req.id });
  req.user = user;
  req.sessionId = req.cookies.cm_session;
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: 'You do not have permission to perform this action.', requestId: req.id });
    next();
  };
}

export function requireCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const header = req.get('x-csrf-token');
  const cookie = req.cookies?.cm_csrf;
  const sessionId = req.cookies?.cm_session;
  const expected = sessionId && sessions.has(sessionId)
    ? csrfTokens.get(sessionId)
    : cookie;
  if (!header || !cookie || !expected || !safeEqual(header, cookie) || !safeEqual(header, expected)) {
    return res.status(403).json({ message: 'Request could not be verified.', requestId: req.id });
  }
  next();
}

export function authStateForTests() { return { sessions, csrfTokens }; }
