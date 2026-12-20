import test from 'node:test';
import assert from 'node:assert/strict';

const ID_RE = /^[a-zA-Z0-9_\-]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PLANS = new Set(['none', 'core', 'pro', 'elite']);
const BOOKING_PLANS = new Set(['core', 'pro', 'elite']);
const BOOKING_TYPES = new Set(['trial', 'tour', 'coach']);
const BOOKING_STATUSES = new Set(['pending', 'confirmed', 'cancelled']);
const REQUEST_TIME = 'SERVER_TIME';

interface AuthCtx {
  uid: string;
  email: string;
  email_verified: boolean;
}

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_RE.test(id);
}

function allowUserCreate(auth: AuthCtx | null, userId: string, data: Record<string, unknown>): boolean {
  if (!auth || !auth.email_verified || auth.uid !== userId || !isValidId(userId)) return false;
  const required = ['uid', 'displayName', 'email', 'selectedPlan', 'createdAt', 'updatedAt'];
  const keys = Object.keys(data);
  if (!required.every((k) => keys.includes(k)) || !keys.every((k) => required.includes(k))) return false;
  return (
    isValidId(data.uid) &&
    data.uid === auth.uid &&
    typeof data.displayName === 'string' && data.displayName.length >= 1 && data.displayName.length <= 100 &&
    typeof data.email === 'string' && data.email.length >= 3 && data.email.length <= 254 && data.email === auth.email &&
    PLANS.has(data.selectedPlan as string) &&
    data.createdAt === REQUEST_TIME &&
    data.updatedAt === REQUEST_TIME
  );
}

function allowUserGet(auth: AuthCtx | null, userId: string): boolean {
  return Boolean(auth && auth.email_verified && isValidId(userId) && auth.uid === userId);
}

function allowBookingCreate(
  auth: AuthCtx | null,
  bookingId: string,
  data: Record<string, unknown>,
  userProfileExists: boolean
): boolean {
  if (!auth || !auth.email_verified || !isValidId(bookingId) || !userProfileExists) return false;
  const required = ['userId', 'type', 'plan', 'preferredDate', 'status', 'createdAt', 'updatedAt'];
  const allowed = [...required, 'notes'];
  const keys = Object.keys(data);
  if (!required.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) return false;
  const notesOk = !('notes' in data) || (typeof data.notes === 'string' && data.notes.length <= 300);
  return (
    isValidId(data.userId) &&
    data.userId === auth.uid &&
    BOOKING_TYPES.has(data.type as string) &&
    BOOKING_PLANS.has(data.plan as string) &&
    typeof data.preferredDate === 'string' && data.preferredDate.length === 10 && DATE_RE.test(data.preferredDate) &&
    notesOk &&
    BOOKING_STATUSES.has(data.status as string) &&
    data.status === 'pending' &&
    data.createdAt === REQUEST_TIME &&
    data.updatedAt === REQUEST_TIME
  );
}

function allowBookingUpdate(
  auth: AuthCtx | null,
  bookingId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): boolean {
  if (!auth || !auth.email_verified || !isValidId(bookingId)) return false;
  if (existing.userId !== auth.uid || incoming.userId !== existing.userId) return false;
  if (incoming.createdAt !== existing.createdAt || incoming.updatedAt !== REQUEST_TIME) return false;
  if (existing.status === 'cancelled') return false;
  const changed = Object.keys({ ...existing, ...incoming }).filter((k) => existing[k] !== incoming[k]);
  if (incoming.status === 'cancelled') {
    return changed.every((k) => k === 'status' || k === 'updatedAt');
  }
  return (
    existing.status === 'pending' &&
    incoming.status === 'pending' &&
    changed.every((k) => ['plan', 'preferredDate', 'notes', 'updatedAt'].includes(k))
  );
}

const alice: AuthCtx = { uid: 'alice_1', email: 'alice@example.com', email_verified: true };
const bob: AuthCtx = { uid: 'bob_2', email: 'bob@example.com', email_verified: true };
const unverified: AuthCtx = { uid: 'alice_1', email: 'alice@example.com', email_verified: false };

const validUser = {
  uid: 'alice_1',
  displayName: 'Alice',
  email: 'alice@example.com',
  selectedPlan: 'core',
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

const validBooking = {
  userId: 'alice_1',
  type: 'trial',
  plan: 'pro',
  preferredDate: '2026-12-28',
  notes: 'Interested in strength coaching',
  status: 'pending',
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

test('valid user and booking payloads succeed', () => {
  assert.equal(allowUserCreate(alice, 'alice_1', validUser), true);
  assert.equal(allowUserGet(alice, 'alice_1'), true);
  assert.equal(allowBookingCreate(alice, 'bk_1', validBooking, true), true);
  assert.equal(
    allowBookingUpdate(alice, 'bk_1', validBooking, { ...validBooking, status: 'cancelled' }),
    true
  );
});

test('Dirty Dozen payloads are all denied', () => {
  assert.equal(allowUserCreate(alice, 'alice_1', { ...validUser, uid: 'bob_2' }), false);
  assert.equal(allowUserCreate(unverified, 'alice_1', validUser), false);
  assert.equal(allowUserGet(bob, 'alice_1'), false);
  assert.equal(allowUserCreate(alice, 'alice_1', { ...validUser, isAdmin: true }), false);
  assert.equal(allowUserCreate(alice, 'bad$id!', validUser), false);
  assert.equal(allowBookingCreate(alice, 'bk_1', { ...validBooking, createdAt: '2020-01-01' }, true), false);
  assert.equal(allowBookingCreate(bob, 'bk_1', validBooking, true), false);
  assert.equal(allowBookingCreate(alice, 'bk_1', { ...validBooking, status: 'confirmed' }, true), false);
  assert.equal(allowBookingCreate(alice, 'bk_1', validBooking, false), false);
  assert.equal(allowBookingCreate(alice, 'bk_1', { ...validBooking, notes: 'x'.repeat(301) }, true), false);
  assert.equal(allowBookingCreate(alice, 'bk_1', { ...validBooking, preferredDate: 'tomorrow' }, true), false);
  assert.equal(
    allowBookingUpdate(
      alice,
      'bk_1',
      { ...validBooking, status: 'cancelled' },
      { ...validBooking, status: 'pending' }
    ),
    false
  );
});
