/**
 * Security rules verification suite (Dirty Dozen attack vectors).
 * Run with @firebase/rules-unit-testing against the Firebase Emulator Suite.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: 'Shadow Admin Grant',
    path: 'admins/attacker',
    expected: 'PERMISSION_DENIED',
    payload: {
      uid: 'attacker',
      email: 'attacker@example.com',
      displayName: 'Attacker',
      grantedBy: 'attacker',
    },
  },
  {
    name: 'Self Role Escalation',
    path: 'users/attacker',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin', isActive: true },
  },
  {
    name: 'Shadow Field Injection',
    path: 'users/attacker',
    expected: 'PERMISSION_DENIED',
    payload: { isVerified: true },
  },
  {
    name: 'Unverified Email Admin Spoof',
    path: 'orders',
    expected: 'PERMISSION_DENIED',
    auth: { email: 'mssabbirload@gmail.com', email_verified: false },
  },
  {
    name: 'Cross-User PII Read',
    path: 'users/customerB',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'customerA' },
  },
  {
    name: 'Order Impersonation',
    path: 'orders/ord-spoof',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'customerB', status: 'pending' },
  },
  {
    name: 'Status Shortcutting on Create',
    path: 'orders/ord-shortcut',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'delivered', paymentStatus: 'paid' },
  },
  {
    name: 'Product Price Tampering',
    path: 'products/prod-1',
    expected: 'PERMISSION_DENIED',
    payload: { regularPrice: 1 },
  },
  {
    name: 'Negative Stock Attack',
    path: 'products/prod-1',
    expected: 'PERMISSION_DENIED',
    payload: { stock: -5 },
  },
  {
    name: 'ID Poisoning',
    path: 'products/' + 'a'.repeat(200),
    expected: 'PERMISSION_DENIED',
    payload: { name: 'Poison' },
  },
  {
    name: 'Chat Hijacking',
    path: 'conversations/customerB/messages/msg-1',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'customerA' },
  },
  {
    name: 'Client Timestamp Forgery',
    path: 'orders/ord-backdate',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00.000Z' },
  },
];
