/**
 * Declared API integration boundary.
 * Entries here reflect real NestJS endpoints in apps/api (not aspirations).
 * `implemented: false` means no real backend endpoint exists yet for that surface.
 */
export const API_ENDPOINTS = {
  health: { path: "/health", implemented: true },

  auth: {
    csrf: { path: "/auth/csrf", implemented: true },
    login: { path: "/auth/login", implemented: true },
    logout: { path: "/auth/logout", implemented: true },
    logoutAll: { path: "/auth/logout-all", implemented: true },
    me: { path: "/auth/me", implemented: true },
    updateProfile: { path: "/auth/me/profile", implemented: true },
    register: { path: "/auth/register", implemented: true },
    requestOtp: { path: "/auth/otp/request", implemented: true },
    verifyOtp: { path: "/auth/otp/verify", implemented: true },
    forgotPassword: { path: "/auth/password/forgot", implemented: true },
    resetPassword: { path: "/auth/password/reset", implemented: true },
    changePassword: { path: "/auth/password/change", implemented: true },
    recover: { path: "/auth/password/forgot", implemented: true },
    sessions: { path: "/auth/sessions", implemented: true },
    session: { path: "/auth/sessions", implemented: true },
    mfa: {
      status: { path: "/auth/mfa/status", implemented: true },
      enroll: { path: "/auth/mfa/enroll", implemented: true },
      enrollVerify: { path: "/auth/mfa/enroll/verify", implemented: true },
      challenge: { path: "/auth/mfa/challenge", implemented: true },
      stepUp: { path: "/auth/mfa/step-up", implemented: true },
      disable: { path: "/auth/mfa/disable", implemented: true },
    },
  },

  catalog: {
    products: { path: "/catalog/products", implemented: true },
    productDetails: { path: "/catalog/products/:slug", implemented: true },
    categories: { path: "/catalog/categories", implemented: true },
    brands: { path: "/catalog/brands", implemented: false },
    suppliers: { path: "/catalog/suppliers", implemented: false },
    search: { path: "/catalog/search", implemented: false },
  },

  buyer: {
    profile: { path: "/buyer/profile", implemented: false },
    addresses: { path: "/buyer/addresses", implemented: true },
    cart: { path: "/buyer/cart", implemented: true },
    checkout: { path: "/buyer/checkout", implemented: true },
    orders: { path: "/buyer/orders", implemented: true },
    cancelOrder: { path: "/orders/:orderId/cancel", implemented: true },
    payments: { path: "/buyer/payments", implemented: false },
    favorites: { path: "/buyer/favorites", implemented: false },
    tickets: { path: "/buyer/tickets", implemented: false },
  },

  seller: {
    onboarding: { path: "/seller/onboarding", implemented: false },
    products: { path: "/seller/products", implemented: true },
    inventory: { path: "/seller/inventory", implemented: true },
    pricing: { path: "/seller/products/:offerId", implemented: true },
    orders: { path: "/seller/orders", implemented: true },
    orderDetail: { path: "/seller/orders/:sellerOrderId", implemented: true },
    shipments: { path: "/seller/shipments", implemented: true },
    payments: { path: "/seller/payments", implemented: true },
    payoutRequests: { path: "/seller/payments/payout-requests", implemented: true },
    reports: { path: "/seller/reports", implemented: false },
  },

  payments: {
    checkout: { path: "/payments/orders/:orderId/checkout", implemented: true },
    callback: { path: "/payments/zarinpal/callback", implemented: true },
  },

  organizations: {
    create: { path: "/organizations", implemented: true },
    list: { path: "/organizations", implemented: true },
    current: { path: "/organizations/current", implemented: true },
    members: { path: "/organizations/current/members", implemented: true },
    memberRole: { path: "/organizations/current/members/:membershipId/role", implemented: true },
    removeMember: { path: "/organizations/current/members/:membershipId", implemented: true },
  },

  admin: {
    context: { path: "/admin/context", implemented: true },
    categories: { path: "/admin/categories", implemented: true },
    users: { path: "/admin/users", implemented: true },
    userStatus: { path: "/admin/users/:id/status", implemented: true },
    userRole: { path: "/admin/users/:id/role", implemented: true },
    userMfaReset: { path: "/admin/users/:id/mfa/reset", implemented: true },
    auditEvents: { path: "/admin/audit-events", implemented: true },
    verification: { path: "/admin/verification", implemented: false },
    moderation: { path: "/admin/moderation", implemented: false },
    orders: { path: "/admin/orders", implemented: false },
    finance: { path: "/admin/finance", implemented: false },
    paymentsReconciliation: { path: "/admin/payments/reconciliation", implemented: true },
    settings: { path: "/admin/settings", implemented: false },
  },
} as const;

export type EndpointKey = keyof typeof API_ENDPOINTS;
