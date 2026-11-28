import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb } from './db.ts';
import { hasPermission, type Permission, type StaffRole, type StaffUser } from '../shared/types.ts';

const COOKIE_NAME = 'kh_staff_session';
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

// Process-scoped fallback secret when SESSION_SECRET env var is unset in dev
const RUNTIME_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET !== 'CHANGE_ME_TO_A_LONG_RANDOM_SECRET'
    ? process.env.SESSION_SECRET
    : crypto.createHash('sha256').update(`kashmir-hotel-dev-${process.cwd()}`).digest('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface SessionPayload {
  uid: number;
  email: string;
  role: StaffRole;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', RUNTIME_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', RUNTIME_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

export function setSessionCookie(res: Response, token: string, req?: Request): void {
  const isHttps = Boolean(req && (req.secure || req.headers['x-forwarded-proto'] === 'https'));
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export interface StaffRequest extends Request {
  staff?: StaffUser;
}

export function getStaffFromRequest(req: Request): StaffUser | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = getDb();
  const row = db
    .prepare('SELECT id, name, email, role, is_active, created_at, last_login_at FROM staff_users WHERE id = ? AND is_active = 1')
    .get(payload.uid) as StaffUser | undefined;
  return row ?? null;
}

export function requireStaff(permission?: Permission) {
  return (req: StaffRequest, res: Response, next: NextFunction) => {
    const staff = getStaffFromRequest(req);
    if (!staff) {
      return res.status(401).json({ error: 'Authentication required. Please sign in to the staff portal.' });
    }
    if (permission && !hasPermission(staff.role, permission)) {
      return res.status(403).json({
        error: `Access denied. Role "${staff.role}" does not have permission "${permission}".`,
      });
    }
    req.staff = staff;
    next();
  };
}

export function logAudit(params: {
  actorType: 'staff' | 'guest' | 'system' | 'webhook';
  actorId?: string | number | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown>;
}): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (actor_type, actor_id, actor_email, action, entity_type, entity_id, details_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      params.actorType,
      params.actorId != null ? String(params.actorId) : null,
      params.actorEmail ?? null,
      params.action,
      params.entityType,
      params.entityId != null ? String(params.entityId) : null,
      JSON.stringify(params.details ?? {})
    );
  } catch (err) {
    console.error('Audit log write failed:', err);
  }
}

// Simple in-memory sliding-window rate limiter per IP + route bucket
const rateBuckets = new Map<string, number[]>();

export function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const arr = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
    if (arr.length >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please pause briefly and try again.' });
    }
    arr.push(now);
    rateBuckets.set(key, arr);
    next();
  };
}
