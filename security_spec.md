# Copperline Gym — Security Specification

## 1. Data Invariants

1. **Identity Isolation**: Every `/users/{userId}` document is strictly private to the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). No user may read or list another user's profile or email (PII).
2. **Owner-Scoped Bookings**: Every `/bookings/{bookingId}` document belongs to exactly one `userId` matching `request.auth.uid`. Queries (`list`) are strictly restricted on the server via `resource.data.userId == request.auth.uid`.
3. **Referential Consistency**: A booking cannot be created without an existing `/users/{userId}` profile belonging to `request.auth.uid`.
4. **No Self-Assigned Status or Privileges**: Clients may only create bookings with `status == 'pending'`. Clients cannot set `status == 'confirmed'` or add shadow fields such as `role` or `isAdmin`.
5. **Terminal State Locking**: Once a booking reaches `status == 'cancelled'`, no subsequent client updates are allowed.
6. **Immutable Ownership & Timestamps**: `uid`, `userId`, and `createdAt` can never change after creation. Both `createdAt` and `updatedAt` must equal `request.time`.
7. **Strict Validation & Resource Bounds**: Every document ID must satisfy `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and every string field enforces explicit `.size()` limits synchronized with `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Attack Payloads

1. **Spoofed User UID on Create**: `POST /users/alice` with `{ uid: "bob", ... }` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: `POST /users/alice` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: `GET /users/alice` as `bob` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection (User)**: `POST /users/alice` with `{ ..., isAdmin: true, role: "owner" }` -> `PERMISSION_DENIED`.
5. **Poisoned Document ID**: `POST /users/alice$bad!id` or 200-char ID -> `PERMISSION_DENIED`.
6. **Forged Client Timestamp**: `POST /bookings/b1` with `{ ..., createdAt: "2020-01-01T00:00:00Z" }` -> `PERMISSION_DENIED`.
7. **Booking For Another User**: `POST /bookings/b1` as `bob` with `{ userId: "alice", ... }` -> `PERMISSION_DENIED`.
8. **Self-Confirmed Booking Status**: `POST /bookings/b1` with `{ ..., status: "confirmed" }` -> `PERMISSION_DENIED`.
9. **Orphaned Booking (No User Profile)**: `POST /bookings/b1` when `/users/{uid}` does not exist -> `PERMISSION_DENIED`.
10. **Oversized Notes Payload**: `POST /bookings/b1` with `notes` string of length `301` -> `PERMISSION_DENIED`.
11. **Invalid Date Format**: `POST /bookings/b1` with `preferredDate: "tomorrow"` -> `PERMISSION_DENIED`.
12. **Resurrecting Cancelled Booking**: `PATCH /bookings/b1` updating `status: "pending"` when existing `status == "cancelled"` -> `PERMISSION_DENIED`.
