// ═══════════════════════════════════════════════════════════
// Development Environment Configuration
// ═══════════════════════════════════════════════════════════
// Change apiUrl to point to your backend server.
// Set useApi to true when the backend is ready.

export const environment = {
  production: false,

  // ── Toggle API mode ──
  // false = use localStorage (current offline mode)
  // true  = call the real backend API
  useApi: false,

  // ── Backend base URL ──
  apiUrl: 'http://localhost:3000/api',

  // ── Request timeout (ms) ──
  requestTimeout: 30000,
};
