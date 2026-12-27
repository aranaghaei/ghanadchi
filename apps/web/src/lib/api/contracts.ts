/**
 * Frontend domain contracts.
 * Marketplace types below define the integration boundary for non-auth domains.
 * IAM contracts mirror the implemented NestJS /api/v1 endpoints exactly.
 */

export type Role = "buyer" | "seller" | "admin";
export type OrderStatus =
  | "draft"
  | "pending_payment"
  | "confirmed"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";
export type VerificationStatus = "pending" | "approved" | "rejected";
export type StockState = "in_stock" | "low_stock" | "out_of_stock";

export interface Money {
  amount: number;
  currency: "IRT";
}

export interface WholesaleTier {
  minQuantity: number;
  unitPrice: number;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  brandSlug: string;
  brandName: string;
  categorySlug: string;
  categoryName: string;
  supplierSlug: string;
  supplierName: string;
  unit: string;
  minOrderQuantity: number;
  stockQuantity: number;
  stockState: StockState;
  basePrice: number;
  wholesaleTiers: WholesaleTier[];
  origin: string;
  shelfLife: string;
  packaging: string;
  storageConditions: string;
  attributes: Array<{ label: string; value: string }>;
}

export interface Category {
  slug: string;
  name: string;
  description: string;
  productCount: number;
  icon: string;
}

export interface Brand {
  slug: string;
  name: string;
  origin: string;
  description: string;
  productCount: number;
}

export interface Supplier {
  slug: string;
  name: string;
  city: string;
  province: string;
  verified: boolean;
  yearsActive: number;
  rating: number;
  description: string;
  categories: string[];
}

export interface Address {
  id: string;
  title: string;
  recipient: string;
  phone: string;
  province: string;
  city: string;
  line: string;
  postalCode: string;
  isDefault: boolean;
}

export interface OrderLine {
  productId: string;
  title: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  code: string;
  createdAt: string;
  status: OrderStatus;
  buyerName: string;
  supplierName: string;
  lines: OrderLine[];
  total: number;
  shippingCity: string;
  paymentStatus: "unpaid" | "paid" | "refunded";
  trackingEvents: Array<{ at: string; title: string; description: string }>;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  tone: "info" | "success" | "warning";
}

export interface Ticket {
  id: string;
  subject: string;
  category: string;
  status: "open" | "in_progress" | "resolved";
  updatedAt: string;
}

/** Legacy wrapper retained for non-auth mock/preview contracts. */
export interface ApiResult<T> {
  data: T;
  meta?: { total: number; page: number; pageSize: number };
}

/* -------------------------------------------------------------------------- */
/* IAM contracts (match apps/api controllers)                                 */
/* -------------------------------------------------------------------------- */

export type PlatformRoleName =
  | "USER"
  | "SUPPORT"
  | "ADMIN"
  | "SUPER_ADMIN"
  | "FINANCE"
  | "OPERATIONS"
  | "CONTENT_MANAGER";

export type PlatformPermission =
  | "admin:access"
  | "admin:dashboard"
  | "admin:users:read"
  | "admin:users:manage"
  | "admin:roles:manage"
  | "admin:mfa:reset"
  | "admin:audit:read"
  | "finance:read"
  | "finance:refund:request"
  | "finance:refund:approve"
  | "finance:reconcile"
  | "support:read"
  | "operations:manage"
  | "content:manage";

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  platformRole: string;
  status: string;
}

export interface AuthResult {
  user: AuthUser;
  expiresAt: string;
  mfaRequired: boolean;
  mfaEnrolled: boolean;
}

export interface OtpRequestResult {
  accepted: boolean;
  expiresInSeconds: number;
  resendAfterSeconds: number;
  message: string;
}

export interface MembershipItem {
  id: string;
  role: string;
  organizationId: string;
  organization: { id: string; name: string; type: string; status: string };
}

export interface MeResponse {
  user: AuthUser;
  platformRole: string;
  permissions: string[];
  mfa: {
    required: boolean;
    enrolled: boolean;
    verified: boolean;
    pending: boolean;
  };
  session: {
    id: string;
    expiresAt: string;
    idleExpiresAt: string;
    createdAt: string;
    authMethod: string | null;
    stepUpVerifiedAt: string | null;
  };
  memberships: MembershipItem[];
}

export interface MfaStatusResponse {
  enabled: boolean;
  enrolled: boolean;
  required: boolean;
  status: "ACTIVE" | "PENDING" | "NONE";
  sessionVerified: boolean;
  remainingRecoveryCodes: number;
  mfaPending: boolean;
  mfaVerified: boolean;
}

export interface SessionItem {
  id: string;
  deviceName: string | null;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  idleExpiresAt: string;
  current: boolean;
  mfaVerified: boolean;
  authMethod: string | null;
}

export interface AdminUserItem {
  id: string;
  email: string | null;
  phone: string | null;
  displayName: string | null;
  firstName: string | null;
  lastName: string | null;
  status: string;
  platformRole: string;
  phoneVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  suspendedReason: string | null;
  mfaEnabled: boolean;
}

export interface AdminUserListResponse {
  items: AdminUserItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminAuditItem {
  id: string;
  occurredAt: string;
  eventType: string;
  outcome: string;
  actorUserId: string | null;
  subjectUserId: string | null;
  sessionId: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown> | null;
  requestId: string | null;
}

export interface AdminAuditListResponse {
  items: AdminAuditItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminContextResponse {
  user: AuthUser;
  platformRole: string;
  permissions: string[];
  mfa: { verified: boolean };
  capabilities: string[];
}
