-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "PlatformRole" AS ENUM ('USER', 'SUPPORT', 'ADMIN', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('PASSWORD', 'GOOGLE', 'APPLE', 'OTP');

-- CreateEnum
CREATE TYPE "OrganizationType" AS ENUM ('INDIVIDUAL', 'COMPANY', 'FACTORY', 'DISTRIBUTOR', 'WHOLESALER', 'RETAILER', 'OTHER');

-- CreateEnum
CREATE TYPE "OrganizationStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "OrganizationRole" AS ENUM ('OWNER', 'ADMIN', 'BUYER', 'PURCHASING_MANAGER', 'FINANCE_MANAGER', 'SELLER_MANAGER', 'WAREHOUSE_MANAGER', 'STAFF');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED', 'REMOVED');

-- CreateEnum
CREATE TYPE "StoreStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'SUSPENDED', 'CLOSED');

-- CreateEnum
CREATE TYPE "VerificationType" AS ENUM ('IDENTITY', 'BUSINESS', 'TAX', 'BANK_ACCOUNT', 'SELLER');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AddressType" AS ENUM ('BUSINESS', 'BILLING', 'SHIPPING', 'WAREHOUSE', 'OTHER');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductUnit" AS ENUM ('PIECE', 'KILOGRAM', 'GRAM', 'TON', 'LITER', 'MILLILITER', 'METER', 'CENTIMETER', 'BOX', 'PACK', 'BAG', 'CARTON', 'SET', 'ROLL', 'PAIR', 'OTHER');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO', 'DOCUMENT');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'OUT_OF_STOCK', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PriceType" AS ENUM ('FIXED', 'NEGOTIABLE', 'REQUEST_QUOTE');

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('PURCHASE_RECEIPT', 'SALE', 'RETURN', 'ADJUSTMENT_INCREASE', 'ADJUSTMENT_DECREASE', 'TRANSFER_IN', 'TRANSFER_OUT', 'RESERVATION', 'RESERVATION_RELEASE', 'DAMAGE', 'EXPIRATION');

-- CreateEnum
CREATE TYPE "StockReservationStatus" AS ENUM ('ACTIVE', 'CONFIRMED', 'RELEASED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WarehouseStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "CartStatus" AS ENUM ('ACTIVE', 'CONVERTED', 'ABANDONED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING_CONFIRMATION', 'CONFIRMED', 'PROCESSING', 'PARTIALLY_SHIPPED', 'SHIPPED', 'PARTIALLY_COMPLETED', 'COMPLETED', 'CANCELLED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SellerOrderStatus" AS ENUM ('PENDING_CONFIRMATION', 'CONFIRMED', 'PROCESSING', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REJECTED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254),
    "phone" VARCHAR(20),
    "passwordHash" VARCHAR(255),
    "firstName" VARCHAR(100),
    "lastName" VARCHAR(100),
    "displayName" VARCHAR(160),
    "avatarKey" VARCHAR(500),
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING',
    "platformRole" "PlatformRole" NOT NULL DEFAULT 'USER',
    "emailVerifiedAt" TIMESTAMP(3),
    "phoneVerifiedAt" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_identities" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "provider" "AuthProvider" NOT NULL,
    "providerAccountId" VARCHAR(255) NOT NULL,
    "passwordHash" VARCHAR(255),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "auth_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" VARCHAR(255) NOT NULL,
    "ipAddress" VARCHAR(45),
    "userAgent" VARCHAR(1000),
    "deviceName" VARCHAR(255),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "legalName" VARCHAR(255),
    "slug" VARCHAR(180) NOT NULL,
    "type" "OrganizationType" NOT NULL,
    "status" "OrganizationStatus" NOT NULL DEFAULT 'PENDING',
    "nationalId" VARCHAR(20),
    "registrationNo" VARCHAR(50),
    "economicCode" VARCHAR(50),
    "description" TEXT,
    "website" VARCHAR(500),
    "email" VARCHAR(254),
    "phone" VARCHAR(20),
    "logoKey" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_memberships" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "OrganizationRole" NOT NULL DEFAULT 'STAFF',
    "status" "MembershipStatus" NOT NULL DEFAULT 'INVITED',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "joinedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_invitations" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "role" "OrganizationRole" NOT NULL DEFAULT 'STAFF',
    "tokenHash" VARCHAR(255) NOT NULL,
    "invitedById" UUID NOT NULL,
    "acceptedById" UUID,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_addresses" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "type" "AddressType" NOT NULL DEFAULT 'BUSINESS',
    "title" VARCHAR(100) NOT NULL,
    "recipient" VARCHAR(160),
    "phone" VARCHAR(20),
    "province" VARCHAR(100) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "district" VARCHAR(100),
    "postalCode" VARCHAR(20),
    "addressLine" VARCHAR(1000) NOT NULL,
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_stores" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "slug" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "logoKey" VARCHAR(500),
    "bannerKey" VARCHAR(500),
    "status" "StoreStatus" NOT NULL DEFAULT 'DRAFT',
    "supportPhone" VARCHAR(20),
    "supportEmail" VARCHAR(254),
    "preparationDays" INTEGER NOT NULL DEFAULT 1,
    "minimumOrderNote" VARCHAR(500),
    "ratingAverage" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "ratingCount" INTEGER NOT NULL DEFAULT 0,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seller_stores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_cases" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "reviewedById" UUID,
    "type" "VerificationType" NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "referenceCode" VARCHAR(100),
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "internalNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_documents" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "uploadedById" UUID NOT NULL,
    "reviewedById" UUID,
    "documentType" VARCHAR(100) NOT NULL,
    "storageKey" VARCHAR(1000) NOT NULL,
    "originalName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(150) NOT NULL,
    "fileSize" BIGINT NOT NULL,
    "checksum" VARCHAR(128),
    "isApproved" BOOLEAN,
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "parentId" UUID,
    "name" VARCHAR(160) NOT NULL,
    "slug" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "iconKey" VARCHAR(500),
    "imageKey" VARCHAR(500),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brands" (
    "id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "slug" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "originCountry" VARCHAR(100),
    "logoKey" VARCHAR(500),
    "website" VARCHAR(500),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(220) NOT NULL,
    "shortDescription" VARCHAR(500),
    "description" TEXT,
    "brandId" UUID,
    "baseUnit" "ProductUnit" NOT NULL DEFAULT 'PIECE',
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "manufacturer" VARCHAR(200),
    "originCountry" VARCHAR(100),
    "barcode" VARCHAR(100),
    "searchKeywords" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_categories" (
    "productId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_categories_pkey" PRIMARY KEY ("productId","categoryId")
);

-- CreateTable
CREATE TABLE "product_variants" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "sku" VARCHAR(100),
    "barcode" VARCHAR(100),
    "unit" "ProductUnit" NOT NULL,
    "netWeight" DECIMAL(12,3),
    "weightUnit" "ProductUnit",
    "attributes" JSONB,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_media" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "type" "MediaType" NOT NULL DEFAULT 'IMAGE',
    "storageKey" VARCHAR(1000) NOT NULL,
    "altText" VARCHAR(255),
    "title" VARCHAR(255),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_attributes" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "value" VARCHAR(500) NOT NULL,
    "unit" VARCHAR(50),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_attributes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_offers" (
    "id" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "variantId" UUID,
    "sellerSku" VARCHAR(100),
    "status" "OfferStatus" NOT NULL DEFAULT 'DRAFT',
    "priceType" "PriceType" NOT NULL DEFAULT 'FIXED',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
    "unitPrice" BIGINT,
    "minimumQuantity" DECIMAL(12,3) NOT NULL DEFAULT 1,
    "maximumQuantity" DECIMAL(12,3),
    "quantityStep" DECIMAL(12,3) NOT NULL DEFAULT 1,
    "preparationDays" INTEGER NOT NULL DEFAULT 1,
    "isNegotiable" BOOLEAN NOT NULL DEFAULT false,
    "availableFrom" TIMESTAMP(3),
    "availableUntil" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "seller_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offer_price_tiers" (
    "id" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "minimumQuantity" DECIMAL(12,3) NOT NULL,
    "maximumQuantity" DECIMAL(12,3),
    "unitPrice" BIGINT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offer_price_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouses" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "province" VARCHAR(100),
    "city" VARCHAR(100),
    "addressLine" VARCHAR(1000),
    "postalCode" VARCHAR(20),
    "phone" VARCHAR(20),
    "status" "WarehouseStatus" NOT NULL DEFAULT 'ACTIVE',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_levels" (
    "id" UUID NOT NULL,
    "warehouseId" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "onHandQuantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "reservedQuantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "reorderPoint" DECIMAL(14,3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_lots" (
    "id" UUID NOT NULL,
    "warehouseId" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "lotNumber" VARCHAR(100) NOT NULL,
    "supplierLotNumber" VARCHAR(100),
    "manufactureDate" TIMESTAMP(3),
    "expirationDate" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "initialQuantity" DECIMAL(14,3) NOT NULL,
    "remainingQuantity" DECIMAL(14,3) NOT NULL,
    "unitCost" BIGINT,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
    "qualityNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" UUID NOT NULL,
    "warehouseId" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "lotId" UUID,
    "type" "StockMovementType" NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "referenceType" VARCHAR(60),
    "referenceId" VARCHAR(100),
    "idempotencyKey" VARCHAR(150),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_reservations" (
    "id" UUID NOT NULL,
    "warehouseId" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "orderItemId" UUID,
    "idempotencyKey" VARCHAR(150) NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "status" "StockReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "referenceType" VARCHAR(60),
    "referenceId" VARCHAR(100),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "confirmedAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carts" (
    "id" UUID NOT NULL,
    "buyerOrganizationId" UUID NOT NULL,
    "createdByUserId" UUID NOT NULL,
    "name" VARCHAR(160),
    "status" "CartStatus" NOT NULL DEFAULT 'ACTIVE',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
    "expiresAt" TIMESTAMP(3),
    "convertedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "carts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cart_items" (
    "id" UUID NOT NULL,
    "cartId" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "note" VARCHAR(500),
    "priceSnapshot" BIGINT,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cart_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "orderNumber" VARCHAR(40) NOT NULL,
    "buyerOrganizationId" UUID NOT NULL,
    "createdByUserId" UUID NOT NULL,
    "sourceCartId" UUID,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING_CONFIRMATION',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
    "subtotalAmount" BIGINT NOT NULL DEFAULT 0,
    "discountAmount" BIGINT NOT NULL DEFAULT 0,
    "shippingAmount" BIGINT NOT NULL DEFAULT 0,
    "taxAmount" BIGINT NOT NULL DEFAULT 0,
    "totalAmount" BIGINT NOT NULL DEFAULT 0,
    "shippingAddressSnapshot" JSONB NOT NULL,
    "billingAddressSnapshot" JSONB,
    "customerNote" TEXT,
    "checkoutIdempotencyKey" VARCHAR(120) NOT NULL,
    "placedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seller_orders" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "sellerOrderNumber" VARCHAR(45) NOT NULL,
    "status" "SellerOrderStatus" NOT NULL DEFAULT 'PENDING_CONFIRMATION',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
    "subtotalAmount" BIGINT NOT NULL DEFAULT 0,
    "discountAmount" BIGINT NOT NULL DEFAULT 0,
    "shippingAmount" BIGINT NOT NULL DEFAULT 0,
    "taxAmount" BIGINT NOT NULL DEFAULT 0,
    "totalAmount" BIGINT NOT NULL DEFAULT 0,
    "sellerNote" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "shippedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seller_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" UUID NOT NULL,
    "sellerOrderId" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "productTitle" VARCHAR(300) NOT NULL,
    "variantTitle" VARCHAR(200),
    "sellerSku" VARCHAR(100),
    "productUnit" VARCHAR(40) NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "unitPrice" BIGINT NOT NULL,
    "discountAmount" BIGINT NOT NULL DEFAULT 0,
    "taxAmount" BIGINT NOT NULL DEFAULT 0,
    "lineTotalAmount" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
    "productSnapshot" JSONB,
    "variantSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_status_history" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "fromStatus" "OrderStatus",
    "toStatus" "OrderStatus" NOT NULL,
    "reason" VARCHAR(500),
    "note" TEXT,
    "changedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_reservation_allocations" (
    "id" UUID NOT NULL,
    "reservationId" UUID NOT NULL,
    "lotId" UUID NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_reservation_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "users_status_createdAt_idx" ON "users"("status", "createdAt");

-- CreateIndex
CREATE INDEX "auth_identities_userId_idx" ON "auth_identities"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "auth_identities_provider_providerAccountId_key" ON "auth_identities"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_tokenHash_key" ON "user_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "user_sessions_userId_expiresAt_idx" ON "user_sessions"("userId", "expiresAt");

-- CreateIndex
CREATE INDEX "user_sessions_expiresAt_idx" ON "user_sessions"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE INDEX "organizations_status_type_idx" ON "organizations"("status", "type");

-- CreateIndex
CREATE INDEX "organizations_nationalId_idx" ON "organizations"("nationalId");

-- CreateIndex
CREATE INDEX "organization_memberships_userId_status_idx" ON "organization_memberships"("userId", "status");

-- CreateIndex
CREATE INDEX "organization_memberships_organizationId_role_status_idx" ON "organization_memberships"("organizationId", "role", "status");

-- CreateIndex
CREATE UNIQUE INDEX "organization_memberships_organizationId_userId_key" ON "organization_memberships"("organizationId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "organization_invitations_tokenHash_key" ON "organization_invitations"("tokenHash");

-- CreateIndex
CREATE INDEX "organization_invitations_organizationId_email_idx" ON "organization_invitations"("organizationId", "email");

-- CreateIndex
CREATE INDEX "organization_invitations_expiresAt_idx" ON "organization_invitations"("expiresAt");

-- CreateIndex
CREATE INDEX "organization_addresses_organizationId_type_idx" ON "organization_addresses"("organizationId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "seller_stores_organizationId_key" ON "seller_stores"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "seller_stores_slug_key" ON "seller_stores"("slug");

-- CreateIndex
CREATE INDEX "seller_stores_status_publishedAt_idx" ON "seller_stores"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "verification_cases_organizationId_type_status_idx" ON "verification_cases"("organizationId", "type", "status");

-- CreateIndex
CREATE INDEX "verification_cases_status_createdAt_idx" ON "verification_cases"("status", "createdAt");

-- CreateIndex
CREATE INDEX "verification_documents_caseId_idx" ON "verification_documents"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE INDEX "categories_parentId_sortOrder_idx" ON "categories"("parentId", "sortOrder");

-- CreateIndex
CREATE INDEX "categories_isActive_sortOrder_idx" ON "categories"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "brands_slug_key" ON "brands"("slug");

-- CreateIndex
CREATE INDEX "brands_isActive_name_idx" ON "brands"("isActive", "name");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE INDEX "products_status_publishedAt_idx" ON "products"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "products_brandId_idx" ON "products"("brandId");

-- CreateIndex
CREATE INDEX "products_name_idx" ON "products"("name");

-- CreateIndex
CREATE INDEX "products_barcode_idx" ON "products"("barcode");

-- CreateIndex
CREATE INDEX "product_categories_categoryId_idx" ON "product_categories"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_sku_key" ON "product_variants"("sku");

-- CreateIndex
CREATE INDEX "product_variants_productId_isActive_idx" ON "product_variants"("productId", "isActive");

-- CreateIndex
CREATE INDEX "product_media_productId_sortOrder_idx" ON "product_media"("productId", "sortOrder");

-- CreateIndex
CREATE INDEX "product_attributes_productId_sortOrder_idx" ON "product_attributes"("productId", "sortOrder");

-- CreateIndex
CREATE INDEX "seller_offers_productId_status_idx" ON "seller_offers"("productId", "status");

-- CreateIndex
CREATE INDEX "seller_offers_storeId_status_idx" ON "seller_offers"("storeId", "status");

-- CreateIndex
CREATE INDEX "seller_offers_status_publishedAt_idx" ON "seller_offers"("status", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "seller_offers_storeId_sellerSku_key" ON "seller_offers"("storeId", "sellerSku");

-- CreateIndex
CREATE INDEX "offer_price_tiers_offerId_minimumQuantity_idx" ON "offer_price_tiers"("offerId", "minimumQuantity");

-- CreateIndex
CREATE INDEX "warehouses_organizationId_status_idx" ON "warehouses"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_organizationId_code_key" ON "warehouses"("organizationId", "code");

-- CreateIndex
CREATE INDEX "inventory_levels_offerId_idx" ON "inventory_levels"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_levels_warehouseId_offerId_key" ON "inventory_levels"("warehouseId", "offerId");

-- CreateIndex
CREATE INDEX "inventory_lots_offerId_expirationDate_idx" ON "inventory_lots"("offerId", "expirationDate");

-- CreateIndex
CREATE INDEX "inventory_lots_warehouseId_expirationDate_idx" ON "inventory_lots"("warehouseId", "expirationDate");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_lots_warehouseId_offerId_lotNumber_key" ON "inventory_lots"("warehouseId", "offerId", "lotNumber");

-- CreateIndex
CREATE INDEX "inventory_lots_wh_offer_exp_received_id_idx" ON "inventory_lots"("warehouseId", "offerId", "expirationDate", "receivedAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_idempotencyKey_key" ON "stock_movements"("idempotencyKey");

-- CreateIndex
CREATE INDEX "stock_movements_warehouseId_createdAt_idx" ON "stock_movements"("warehouseId", "createdAt");

-- CreateIndex
CREATE INDEX "stock_movements_offerId_createdAt_idx" ON "stock_movements"("offerId", "createdAt");

-- CreateIndex
CREATE INDEX "stock_movements_referenceType_referenceId_idx" ON "stock_movements"("referenceType", "referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_reservations_idempotencyKey_key" ON "stock_reservations"("idempotencyKey");

-- CreateIndex
CREATE INDEX "stock_reservations_orderItemId_idx" ON "stock_reservations"("orderItemId");

-- CreateIndex
CREATE INDEX "stock_reservations_warehouseId_offerId_status_idx" ON "stock_reservations"("warehouseId", "offerId", "status");

-- CreateIndex
CREATE INDEX "stock_reservations_status_expiresAt_idx" ON "stock_reservations"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "stock_reservations_referenceType_referenceId_idx" ON "stock_reservations"("referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "carts_buyerOrganizationId_status_updatedAt_idx" ON "carts"("buyerOrganizationId", "status", "updatedAt");

-- CreateIndex
CREATE INDEX "carts_createdByUserId_status_idx" ON "carts"("createdByUserId", "status");

-- CreateIndex
CREATE INDEX "cart_items_offerId_idx" ON "cart_items"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "cart_items_cartId_offerId_key" ON "cart_items"("cartId", "offerId");

-- CreateIndex
CREATE UNIQUE INDEX "orders_orderNumber_key" ON "orders"("orderNumber");

-- CreateIndex
CREATE INDEX "orders_buyerOrganizationId_status_createdAt_idx" ON "orders"("buyerOrganizationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "orders_createdByUserId_createdAt_idx" ON "orders"("createdByUserId", "createdAt");

-- CreateIndex
CREATE INDEX "orders_status_createdAt_idx" ON "orders"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "orders_buyerOrganizationId_checkoutIdempotencyKey_key" ON "orders"("buyerOrganizationId", "checkoutIdempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "seller_orders_sellerOrderNumber_key" ON "seller_orders"("sellerOrderNumber");

-- CreateIndex
CREATE INDEX "seller_orders_storeId_status_createdAt_idx" ON "seller_orders"("storeId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "seller_orders_orderId_status_idx" ON "seller_orders"("orderId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "seller_orders_orderId_storeId_key" ON "seller_orders"("orderId", "storeId");

-- CreateIndex
CREATE INDEX "order_items_sellerOrderId_idx" ON "order_items"("sellerOrderId");

-- CreateIndex
CREATE INDEX "order_items_offerId_idx" ON "order_items"("offerId");

-- CreateIndex
CREATE INDEX "order_status_history_orderId_createdAt_idx" ON "order_status_history"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "order_status_history_toStatus_createdAt_idx" ON "order_status_history"("toStatus", "createdAt");

-- CreateIndex
CREATE INDEX "stock_reservation_allocations_lotId_idx" ON "stock_reservation_allocations"("lotId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_reservation_allocations_reservationId_lotId_key" ON "stock_reservation_allocations"("reservationId", "lotId");

-- AddForeignKey
ALTER TABLE "auth_identities" ADD CONSTRAINT "auth_identities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_memberships" ADD CONSTRAINT "organization_memberships_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_memberships" ADD CONSTRAINT "organization_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_invitations" ADD CONSTRAINT "organization_invitations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_invitations" ADD CONSTRAINT "organization_invitations_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_invitations" ADD CONSTRAINT "organization_invitations_acceptedById_fkey" FOREIGN KEY ("acceptedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_addresses" ADD CONSTRAINT "organization_addresses_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_stores" ADD CONSTRAINT "seller_stores_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_cases" ADD CONSTRAINT "verification_cases_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_cases" ADD CONSTRAINT "verification_cases_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_cases" ADD CONSTRAINT "verification_cases_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "verification_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_attributes" ADD CONSTRAINT "product_attributes_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_offers" ADD CONSTRAINT "seller_offers_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "seller_stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_offers" ADD CONSTRAINT "seller_offers_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_offers" ADD CONSTRAINT "seller_offers_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_price_tiers" ADD CONSTRAINT "offer_price_tiers_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "seller_offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_levels" ADD CONSTRAINT "inventory_levels_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_levels" ADD CONSTRAINT "inventory_levels_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "seller_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "seller_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "seller_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "inventory_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "seller_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carts" ADD CONSTRAINT "carts_buyerOrganizationId_fkey" FOREIGN KEY ("buyerOrganizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carts" ADD CONSTRAINT "carts_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "carts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "seller_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_buyerOrganizationId_fkey" FOREIGN KEY ("buyerOrganizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_orders" ADD CONSTRAINT "seller_orders_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_orders" ADD CONSTRAINT "seller_orders_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "seller_stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_sellerOrderId_fkey" FOREIGN KEY ("sellerOrderId") REFERENCES "seller_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "seller_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservation_allocations" ADD CONSTRAINT "stock_reservation_allocations_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "stock_reservations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservation_allocations" ADD CONSTRAINT "stock_reservation_allocations_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "inventory_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Ghanadchi database integrity hardening
-- PostgreSQL-only constraints/triggers not expressible in Prisma schema.
-- These are intentionally kept in migration history and are replayed in shadow DB.
-- ---------------------------------------------------------------------------

-- Range and quantity invariants.
ALTER TABLE "organization_addresses"
  ADD CONSTRAINT "organization_addresses_latitude_range_chk"
    CHECK ("latitude" IS NULL OR ("latitude" >= -90 AND "latitude" <= 90)),
  ADD CONSTRAINT "organization_addresses_longitude_range_chk"
    CHECK ("longitude" IS NULL OR ("longitude" >= -180 AND "longitude" <= 180));

ALTER TABLE "seller_stores"
  ADD CONSTRAINT "seller_stores_preparation_days_nonnegative_chk"
    CHECK ("preparationDays" >= 0),
  ADD CONSTRAINT "seller_stores_rating_average_range_chk"
    CHECK ("ratingAverage" >= 0 AND "ratingAverage" <= 5),
  ADD CONSTRAINT "seller_stores_rating_count_nonnegative_chk"
    CHECK ("ratingCount" >= 0);

ALTER TABLE "verification_documents"
  ADD CONSTRAINT "verification_documents_file_size_positive_chk"
    CHECK ("fileSize" > 0);

ALTER TABLE "product_variants"
  ADD CONSTRAINT "product_variants_net_weight_positive_chk"
    CHECK ("netWeight" IS NULL OR "netWeight" > 0),
  ADD CONSTRAINT "product_variants_weight_unit_consistency_chk"
    CHECK (("netWeight" IS NULL) = ("weightUnit" IS NULL));

ALTER TABLE "seller_offers"
  ADD CONSTRAINT "seller_offers_minimum_quantity_positive_chk"
    CHECK ("minimumQuantity" > 0),
  ADD CONSTRAINT "seller_offers_quantity_step_positive_chk"
    CHECK ("quantityStep" > 0),
  ADD CONSTRAINT "seller_offers_maximum_quantity_chk"
    CHECK ("maximumQuantity" IS NULL OR "maximumQuantity" >= "minimumQuantity"),
  ADD CONSTRAINT "seller_offers_unit_price_nonnegative_chk"
    CHECK ("unitPrice" IS NULL OR "unitPrice" >= 0),
  ADD CONSTRAINT "seller_offers_preparation_days_nonnegative_chk"
    CHECK ("preparationDays" >= 0),
  ADD CONSTRAINT "seller_offers_availability_window_chk"
    CHECK ("availableFrom" IS NULL OR "availableUntil" IS NULL OR "availableUntil" > "availableFrom");

ALTER TABLE "offer_price_tiers"
  ADD CONSTRAINT "offer_price_tiers_minimum_quantity_positive_chk"
    CHECK ("minimumQuantity" > 0),
  ADD CONSTRAINT "offer_price_tiers_maximum_quantity_chk"
    CHECK ("maximumQuantity" IS NULL OR "maximumQuantity" >= "minimumQuantity"),
  ADD CONSTRAINT "offer_price_tiers_unit_price_nonnegative_chk"
    CHECK ("unitPrice" >= 0);

ALTER TABLE "inventory_levels"
  ADD CONSTRAINT "inventory_levels_on_hand_nonnegative_chk"
    CHECK ("onHandQuantity" >= 0),
  ADD CONSTRAINT "inventory_levels_reserved_nonnegative_chk"
    CHECK ("reservedQuantity" >= 0),
  ADD CONSTRAINT "inventory_levels_reserved_not_above_on_hand_chk"
    CHECK ("reservedQuantity" <= "onHandQuantity"),
  ADD CONSTRAINT "inventory_levels_reorder_point_nonnegative_chk"
    CHECK ("reorderPoint" IS NULL OR "reorderPoint" >= 0);

ALTER TABLE "inventory_lots"
  ADD CONSTRAINT "inventory_lots_initial_quantity_positive_chk"
    CHECK ("initialQuantity" > 0),
  ADD CONSTRAINT "inventory_lots_remaining_quantity_nonnegative_chk"
    CHECK ("remainingQuantity" >= 0),
  ADD CONSTRAINT "inventory_lots_remaining_not_above_initial_chk"
    CHECK ("remainingQuantity" <= "initialQuantity"),
  ADD CONSTRAINT "inventory_lots_unit_cost_nonnegative_chk"
    CHECK ("unitCost" IS NULL OR "unitCost" >= 0),
  ADD CONSTRAINT "inventory_lots_manufacture_expiration_dates_chk"
    CHECK ("manufactureDate" IS NULL OR "expirationDate" IS NULL OR "manufactureDate" <= "expirationDate");

ALTER TABLE "stock_movements"
  ADD CONSTRAINT "stock_movements_quantity_positive_chk"
    CHECK ("quantity" > 0);

ALTER TABLE "stock_reservations"
  ADD CONSTRAINT "stock_reservations_quantity_positive_chk"
    CHECK ("quantity" > 0),
  ADD CONSTRAINT "stock_reservations_expiration_after_creation_chk"
    CHECK ("expiresAt" > "createdAt"),
  ADD CONSTRAINT "stock_reservations_lifecycle_timestamps_chk"
    CHECK (
      ("status" = 'ACTIVE' AND "confirmedAt" IS NULL AND "releasedAt" IS NULL)
      OR ("status" = 'CONFIRMED' AND "confirmedAt" IS NOT NULL AND "releasedAt" IS NULL)
      OR ("status" IN ('RELEASED', 'EXPIRED', 'CANCELLED') AND "confirmedAt" IS NULL AND "releasedAt" IS NOT NULL)
    );

ALTER TABLE "stock_reservation_allocations"
  ADD CONSTRAINT "stock_reservation_allocations_quantity_positive_chk"
    CHECK ("quantity" > 0);

ALTER TABLE "cart_items"
  ADD CONSTRAINT "cart_items_quantity_positive_chk"
    CHECK ("quantity" > 0),
  ADD CONSTRAINT "cart_items_price_snapshot_nonnegative_chk"
    CHECK ("priceSnapshot" IS NULL OR "priceSnapshot" >= 0);

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_amounts_nonnegative_chk"
    CHECK (
      "subtotalAmount" >= 0 AND "discountAmount" >= 0 AND
      "shippingAmount" >= 0 AND "taxAmount" >= 0 AND "totalAmount" >= 0
    ),
  ADD CONSTRAINT "orders_discount_not_above_subtotal_chk"
    CHECK ("discountAmount" <= "subtotalAmount");

ALTER TABLE "seller_orders"
  ADD CONSTRAINT "seller_orders_amounts_nonnegative_chk"
    CHECK (
      "subtotalAmount" >= 0 AND "discountAmount" >= 0 AND
      "shippingAmount" >= 0 AND "taxAmount" >= 0 AND "totalAmount" >= 0
    ),
  ADD CONSTRAINT "seller_orders_discount_not_above_subtotal_chk"
    CHECK ("discountAmount" <= "subtotalAmount");

ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_quantity_positive_chk"
    CHECK ("quantity" > 0),
  ADD CONSTRAINT "order_items_amounts_nonnegative_chk"
    CHECK (
      "unitPrice" >= 0 AND "discountAmount" >= 0 AND
      "taxAmount" >= 0 AND "lineTotalAmount" >= 0
    );

ALTER TABLE "user_sessions"
  ADD CONSTRAINT "user_sessions_expiration_after_creation_chk"
    CHECK ("expiresAt" > "createdAt");

ALTER TABLE "carts"
  ADD CONSTRAINT "carts_expiration_after_creation_chk"
    CHECK ("expiresAt" IS NULL OR "expiresAt" > "createdAt");

-- Normalize URL slugs at the database boundary and make email uniqueness
-- case-insensitive even if an application path forgets to normalize casing.
ALTER TABLE "organizations"
  ADD CONSTRAINT "organizations_slug_normalized_chk"
    CHECK ("slug" <> '' AND "slug" = lower("slug") AND "slug" = btrim("slug"));

ALTER TABLE "seller_stores"
  ADD CONSTRAINT "seller_stores_slug_normalized_chk"
    CHECK ("slug" <> '' AND "slug" = lower("slug") AND "slug" = btrim("slug"));

ALTER TABLE "categories"
  ADD CONSTRAINT "categories_slug_normalized_chk"
    CHECK ("slug" <> '' AND "slug" = lower("slug") AND "slug" = btrim("slug"));

ALTER TABLE "brands"
  ADD CONSTRAINT "brands_slug_normalized_chk"
    CHECK ("slug" <> '' AND "slug" = lower("slug") AND "slug" = btrim("slug"));

ALTER TABLE "products"
  ADD CONSTRAINT "products_slug_normalized_chk"
    CHECK ("slug" <> '' AND "slug" = lower("slug") AND "slug" = btrim("slug"));

CREATE UNIQUE INDEX "users_email_case_insensitive_key"
  ON "users" (lower("email"))
  WHERE "email" IS NOT NULL;

-- Partial unique indexes encode "at most one default/primary" without
-- preventing multiple non-default rows.
CREATE UNIQUE INDEX "organization_addresses_one_default_per_type_key"
  ON "organization_addresses" ("organizationId", "type")
  WHERE "isDefault" = true;

CREATE UNIQUE INDEX "warehouses_one_default_per_organization_key"
  ON "warehouses" ("organizationId")
  WHERE "isDefault" = true;

CREATE UNIQUE INDEX "product_variants_one_default_per_product_key"
  ON "product_variants" ("productId")
  WHERE "isDefault" = true;

CREATE UNIQUE INDEX "product_media_one_primary_per_product_key"
  ON "product_media" ("productId")
  WHERE "isPrimary" = true;

CREATE UNIQUE INDEX "product_categories_one_primary_per_product_key"
  ON "product_categories" ("productId")
  WHERE "isPrimary" = true;

-- Cross-row consistency checks. These are implemented as triggers because
-- Prisma relations cannot safely model overlapping composite relation fields.
CREATE FUNCTION "ghanadchi_validate_seller_offer_variant"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  variant_product_id UUID;
BEGIN
  IF NEW."variantId" IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT "productId"
    INTO variant_product_id
    FROM "product_variants"
   WHERE "id" = NEW."variantId"
   FOR SHARE;

  IF NOT FOUND OR variant_product_id IS DISTINCT FROM NEW."productId" THEN
    RAISE EXCEPTION 'Seller offer variant must belong to the same product'
      USING ERRCODE = '23514',
            CONSTRAINT = 'seller_offers_variant_product_consistency';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "seller_offers_variant_product_consistency_trg"
BEFORE INSERT OR UPDATE OF "variantId", "productId"
ON "seller_offers"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_validate_seller_offer_variant"();

CREATE FUNCTION "ghanadchi_prevent_variant_product_reassignment"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW."productId" IS DISTINCT FROM OLD."productId"
     AND EXISTS (
       SELECT 1 FROM "seller_offers"
        WHERE "variantId" = OLD."id"
     ) THEN
    RAISE EXCEPTION 'A product variant referenced by seller offers cannot change product'
      USING ERRCODE = '23514',
            CONSTRAINT = 'product_variants_product_immutable_when_offered';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "product_variants_product_immutable_trg"
BEFORE UPDATE OF "productId"
ON "product_variants"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_prevent_variant_product_reassignment"();

CREATE FUNCTION "ghanadchi_validate_stock_movement_lot"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  lot_warehouse_id UUID;
  lot_offer_id UUID;
BEGIN
  IF NEW."lotId" IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT "warehouseId", "offerId"
    INTO lot_warehouse_id, lot_offer_id
    FROM "inventory_lots"
   WHERE "id" = NEW."lotId"
   FOR SHARE;

  IF NOT FOUND
     OR lot_warehouse_id IS DISTINCT FROM NEW."warehouseId"
     OR lot_offer_id IS DISTINCT FROM NEW."offerId" THEN
    RAISE EXCEPTION 'Stock movement lot must belong to the same warehouse and offer'
      USING ERRCODE = '23514',
            CONSTRAINT = 'stock_movements_lot_scope_consistency';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "stock_movements_lot_scope_consistency_trg"
BEFORE INSERT OR UPDATE OF "lotId", "warehouseId", "offerId"
ON "stock_movements"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_validate_stock_movement_lot"();

CREATE FUNCTION "ghanadchi_validate_reservation_allocation_scope"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  reservation_warehouse_id UUID;
  reservation_offer_id UUID;
  lot_warehouse_id UUID;
  lot_offer_id UUID;
BEGIN
  SELECT "warehouseId", "offerId"
    INTO reservation_warehouse_id, reservation_offer_id
    FROM "stock_reservations"
   WHERE "id" = NEW."reservationId"
   FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock reservation allocation references a missing reservation'
      USING ERRCODE = '23503',
            CONSTRAINT = 'stock_reservation_allocations_reservation_scope';
  END IF;

  SELECT "warehouseId", "offerId"
    INTO lot_warehouse_id, lot_offer_id
    FROM "inventory_lots"
   WHERE "id" = NEW."lotId"
   FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock reservation allocation references a missing lot'
      USING ERRCODE = '23503',
            CONSTRAINT = 'stock_reservation_allocations_lot_scope';
  END IF;

  IF reservation_warehouse_id IS DISTINCT FROM lot_warehouse_id
     OR reservation_offer_id IS DISTINCT FROM lot_offer_id THEN
    RAISE EXCEPTION 'Reservation allocation lot must belong to the reservation warehouse and offer'
      USING ERRCODE = '23514',
            CONSTRAINT = 'stock_reservation_allocations_scope_consistency';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "stock_reservation_allocations_scope_consistency_trg"
BEFORE INSERT OR UPDATE OF "reservationId", "lotId"
ON "stock_reservation_allocations"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_validate_reservation_allocation_scope"();

-- Once referenced, the scope-defining fields are immutable. This closes the
-- reverse-update path that could otherwise invalidate a previously valid row.
CREATE FUNCTION "ghanadchi_prevent_inventory_lot_scope_reassignment"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF (NEW."warehouseId" IS DISTINCT FROM OLD."warehouseId"
      OR NEW."offerId" IS DISTINCT FROM OLD."offerId")
     AND (
       EXISTS (SELECT 1 FROM "stock_movements" WHERE "lotId" = OLD."id")
       OR EXISTS (SELECT 1 FROM "stock_reservation_allocations" WHERE "lotId" = OLD."id")
     ) THEN
    RAISE EXCEPTION 'An inventory lot referenced by movements or allocations cannot change warehouse or offer'
      USING ERRCODE = '23514',
            CONSTRAINT = 'inventory_lots_scope_immutable_when_referenced';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "inventory_lots_scope_immutable_trg"
BEFORE UPDATE OF "warehouseId", "offerId"
ON "inventory_lots"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_prevent_inventory_lot_scope_reassignment"();

CREATE FUNCTION "ghanadchi_prevent_reservation_scope_reassignment"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF (NEW."warehouseId" IS DISTINCT FROM OLD."warehouseId"
      OR NEW."offerId" IS DISTINCT FROM OLD."offerId")
     AND EXISTS (
       SELECT 1 FROM "stock_reservation_allocations"
        WHERE "reservationId" = OLD."id"
     ) THEN
    RAISE EXCEPTION 'A stock reservation with allocations cannot change warehouse or offer'
      USING ERRCODE = '23514',
            CONSTRAINT = 'stock_reservations_scope_immutable_when_allocated';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "stock_reservations_scope_immutable_trg"
BEFORE UPDATE OF "warehouseId", "offerId"
ON "stock_reservations"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_prevent_reservation_scope_reassignment"();



-- Warehouse and offer must always belong to the same seller organization.
CREATE FUNCTION "ghanadchi_validate_warehouse_offer_scope"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  warehouse_organization_id UUID;
  offer_organization_id UUID;
BEGIN
  SELECT w."organizationId", s."organizationId"
    INTO warehouse_organization_id, offer_organization_id
    FROM "warehouses" w
    JOIN "seller_offers" o ON o."id" = NEW."offerId"
    JOIN "seller_stores" s ON s."id" = o."storeId"
   WHERE w."id" = NEW."warehouseId"
   FOR SHARE OF w, o, s;

  IF NOT FOUND OR warehouse_organization_id IS DISTINCT FROM offer_organization_id THEN
    RAISE EXCEPTION 'Warehouse and seller offer must belong to the same organization'
      USING ERRCODE = '23514',
            CONSTRAINT = 'inventory_warehouse_offer_organization_scope';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "inventory_levels_warehouse_offer_scope_trg"
BEFORE INSERT OR UPDATE OF "warehouseId", "offerId"
ON "inventory_levels"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_validate_warehouse_offer_scope"();

CREATE TRIGGER "inventory_lots_warehouse_offer_scope_trg"
BEFORE INSERT OR UPDATE OF "warehouseId", "offerId"
ON "inventory_lots"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_validate_warehouse_offer_scope"();

CREATE TRIGGER "stock_reservations_warehouse_offer_scope_trg"
BEFORE INSERT OR UPDATE OF "warehouseId", "offerId"
ON "stock_reservations"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_validate_warehouse_offer_scope"();

CREATE TRIGGER "stock_movements_warehouse_offer_scope_trg"
BEFORE INSERT OR UPDATE OF "warehouseId", "offerId"
ON "stock_movements"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_validate_warehouse_offer_scope"();

-- Keep organization ownership stable once inventory data exists.
CREATE FUNCTION "ghanadchi_prevent_warehouse_organization_reassignment"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW."organizationId" IS DISTINCT FROM OLD."organizationId"
     AND (
       EXISTS (SELECT 1 FROM "inventory_levels" WHERE "warehouseId" = OLD."id")
       OR EXISTS (SELECT 1 FROM "inventory_lots" WHERE "warehouseId" = OLD."id")
       OR EXISTS (SELECT 1 FROM "stock_reservations" WHERE "warehouseId" = OLD."id")
       OR EXISTS (SELECT 1 FROM "stock_movements" WHERE "warehouseId" = OLD."id")
     ) THEN
    RAISE EXCEPTION 'A warehouse with inventory history cannot change organization'
      USING ERRCODE = '23514',
            CONSTRAINT = 'warehouses_organization_immutable_when_used';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "warehouses_organization_immutable_trg"
BEFORE UPDATE OF "organizationId"
ON "warehouses"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_prevent_warehouse_organization_reassignment"();

CREATE FUNCTION "ghanadchi_prevent_store_organization_reassignment"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW."organizationId" IS DISTINCT FROM OLD."organizationId"
     AND EXISTS (
       SELECT 1 FROM "seller_offers" WHERE "storeId" = OLD."id"
     ) THEN
    RAISE EXCEPTION 'A seller store with offers cannot change organization'
      USING ERRCODE = '23514',
            CONSTRAINT = 'seller_stores_organization_immutable_when_offered';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "seller_stores_organization_immutable_trg"
BEFORE UPDATE OF "organizationId"
ON "seller_stores"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_prevent_store_organization_reassignment"();

-- Enforce that allocation quantities exactly equal their reservation quantity.
-- Deferred execution allows a reservation and its allocations to be inserted
-- atomically in one transaction.
CREATE FUNCTION "ghanadchi_assert_reservation_allocation_total"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  target_reservation_ids UUID[];
  target_reservation_id UUID;
  expected_quantity NUMERIC(14,3);
  allocated_quantity NUMERIC(30,3);
BEGIN
  IF TG_TABLE_NAME = 'stock_reservations' THEN
    target_reservation_ids := ARRAY[NEW."id"];
  ELSIF TG_OP = 'DELETE' THEN
    target_reservation_ids := ARRAY[OLD."reservationId"];
  ELSIF TG_OP = 'UPDATE'
        AND OLD."reservationId" IS DISTINCT FROM NEW."reservationId" THEN
    target_reservation_ids := ARRAY[OLD."reservationId", NEW."reservationId"];
  ELSE
    target_reservation_ids := ARRAY[NEW."reservationId"];
  END IF;

  FOREACH target_reservation_id IN ARRAY target_reservation_ids LOOP
    SELECT "quantity"
      INTO expected_quantity
      FROM "stock_reservations"
     WHERE "id" = target_reservation_id;

    -- The reservation may have been deleted in the same transaction.
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    SELECT COALESCE(SUM("quantity"), 0)
      INTO allocated_quantity
      FROM "stock_reservation_allocations"
     WHERE "reservationId" = target_reservation_id;

    IF allocated_quantity IS DISTINCT FROM expected_quantity THEN
      RAISE EXCEPTION 'Stock reservation allocation total must equal reservation quantity'
        USING ERRCODE = '23514',
              CONSTRAINT = 'stock_reservation_allocation_total_consistency';
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "stock_reservations_allocation_total_chk_trg"
AFTER INSERT OR UPDATE
ON "stock_reservations"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_assert_reservation_allocation_total"();

CREATE CONSTRAINT TRIGGER "stock_reservation_allocations_total_chk_trg"
AFTER INSERT OR UPDATE OR DELETE
ON "stock_reservation_allocations"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_assert_reservation_allocation_total"();

-- A lot cannot have more ACTIVE reservation allocations than its remaining
-- physical quantity. Serialize the deferred check on the corresponding
-- inventory aggregate row, matching the application lock order.
CREATE FUNCTION "ghanadchi_assert_active_lot_allocations"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  target_lot_ids UUID[];
  target_lot_id UUID;
  target_warehouse_id UUID;
  target_offer_id UUID;
  lot_remaining NUMERIC(14,3);
  active_allocated NUMERIC(30,3);
BEGIN
  IF TG_TABLE_NAME = 'inventory_lots' THEN
    IF TG_OP = 'DELETE' THEN
      target_lot_ids := ARRAY[OLD."id"];
    ELSE
      target_lot_ids := ARRAY[NEW."id"];
    END IF;
  ELSIF TG_TABLE_NAME = 'stock_reservations' THEN
    target_lot_ids := ARRAY(
      SELECT DISTINCT "lotId"
        FROM "stock_reservation_allocations"
       WHERE "reservationId" = NEW."id"
    );
  ELSIF TG_OP = 'DELETE' THEN
    target_lot_ids := ARRAY[OLD."lotId"];
  ELSE
    target_lot_ids := ARRAY[NEW."lotId"];
    IF TG_OP = 'UPDATE' AND OLD."lotId" IS DISTINCT FROM NEW."lotId" THEN
      target_lot_ids := array_append(target_lot_ids, OLD."lotId");
    END IF;
  END IF;

  FOREACH target_lot_id IN ARRAY target_lot_ids LOOP
    IF target_lot_id IS NULL THEN
      CONTINUE;
    END IF;

    SELECT "warehouseId", "offerId", "remainingQuantity"
      INTO target_warehouse_id, target_offer_id, lot_remaining
      FROM "inventory_lots"
     WHERE "id" = target_lot_id;

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    PERFORM 1
      FROM "inventory_levels"
     WHERE "warehouseId" = target_warehouse_id
       AND "offerId" = target_offer_id
     FOR UPDATE;

    SELECT COALESCE(SUM(a."quantity"), 0)
      INTO active_allocated
      FROM "stock_reservation_allocations" a
      JOIN "stock_reservations" r ON r."id" = a."reservationId"
     WHERE a."lotId" = target_lot_id
       AND r."status" = 'ACTIVE';

    IF active_allocated > lot_remaining THEN
      RAISE EXCEPTION 'Active reservations exceed the remaining quantity of an inventory lot'
        USING ERRCODE = '23514',
              CONSTRAINT = 'inventory_lot_active_allocations_within_remaining';
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "inventory_lots_active_allocations_chk_trg"
AFTER INSERT OR UPDATE OR DELETE
ON "inventory_lots"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_assert_active_lot_allocations"();

CREATE CONSTRAINT TRIGGER "stock_reservations_active_allocations_chk_trg"
AFTER INSERT OR UPDATE
ON "stock_reservations"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_assert_active_lot_allocations"();

CREATE CONSTRAINT TRIGGER "stock_reservation_allocations_active_lot_chk_trg"
AFTER INSERT OR UPDATE OR DELETE
ON "stock_reservation_allocations"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_assert_active_lot_allocations"();

-- The inventory aggregate must equal the sum of remaining quantities in its
-- lots. Both sides are checked at commit so receipt/confirmation can update
-- the lot and aggregate atomically.
CREATE FUNCTION "ghanadchi_check_inventory_pair_total"(
  target_warehouse_id UUID,
  target_offer_id UUID
)
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  lot_total NUMERIC(30,3);
  lot_count BIGINT;
  aggregate_on_hand NUMERIC(14,3);
  level_exists BOOLEAN;
BEGIN
  PERFORM 1
    FROM "inventory_levels"
   WHERE "warehouseId" = target_warehouse_id
     AND "offerId" = target_offer_id
   FOR UPDATE;

  SELECT "onHandQuantity"
    INTO aggregate_on_hand
    FROM "inventory_levels"
   WHERE "warehouseId" = target_warehouse_id
     AND "offerId" = target_offer_id;
  level_exists := FOUND;

  SELECT COALESCE(SUM("remainingQuantity"), 0), COUNT(*)
    INTO lot_total, lot_count
    FROM "inventory_lots"
   WHERE "warehouseId" = target_warehouse_id
     AND "offerId" = target_offer_id;

  IF level_exists AND aggregate_on_hand IS DISTINCT FROM lot_total THEN
    RAISE EXCEPTION 'Inventory on-hand quantity must equal the sum of remaining lot quantities'
      USING ERRCODE = '23514',
            CONSTRAINT = 'inventory_level_lot_total_consistency';
  END IF;

  IF NOT level_exists AND lot_count > 0 THEN
    RAISE EXCEPTION 'Inventory lots require a matching inventory level'
      USING ERRCODE = '23514',
            CONSTRAINT = 'inventory_lots_require_inventory_level';
  END IF;
END;
$$;

CREATE FUNCTION "ghanadchi_assert_inventory_lot_total"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'inventory_levels' THEN
    IF TG_OP = 'INSERT' THEN
      PERFORM "ghanadchi_check_inventory_pair_total"(NEW."warehouseId", NEW."offerId");
    ELSIF TG_OP = 'DELETE' THEN
      PERFORM "ghanadchi_check_inventory_pair_total"(OLD."warehouseId", OLD."offerId");
    ELSE
      PERFORM "ghanadchi_check_inventory_pair_total"(NEW."warehouseId", NEW."offerId");
      IF OLD."warehouseId" IS DISTINCT FROM NEW."warehouseId"
         OR OLD."offerId" IS DISTINCT FROM NEW."offerId" THEN
        PERFORM "ghanadchi_check_inventory_pair_total"(OLD."warehouseId", OLD."offerId");
      END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'inventory_lots' THEN
    IF TG_OP = 'INSERT' THEN
      PERFORM "ghanadchi_check_inventory_pair_total"(NEW."warehouseId", NEW."offerId");
    ELSIF TG_OP = 'DELETE' THEN
      PERFORM "ghanadchi_check_inventory_pair_total"(OLD."warehouseId", OLD."offerId");
    ELSE
      PERFORM "ghanadchi_check_inventory_pair_total"(NEW."warehouseId", NEW."offerId");
      IF OLD."warehouseId" IS DISTINCT FROM NEW."warehouseId"
         OR OLD."offerId" IS DISTINCT FROM NEW."offerId" THEN
        PERFORM "ghanadchi_check_inventory_pair_total"(OLD."warehouseId", OLD."offerId");
      END IF;
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "inventory_levels_lot_total_chk_trg"
AFTER INSERT OR UPDATE OR DELETE
ON "inventory_levels"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_assert_inventory_lot_total"();

CREATE CONSTRAINT TRIGGER "inventory_lots_lot_total_chk_trg"
AFTER INSERT OR UPDATE OR DELETE
ON "inventory_lots"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_assert_inventory_lot_total"();



CREATE FUNCTION "ghanadchi_prevent_offer_store_reassignment"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW."storeId" IS DISTINCT FROM OLD."storeId"
     AND (
       EXISTS (SELECT 1 FROM "inventory_levels" WHERE "offerId" = OLD."id")
       OR EXISTS (SELECT 1 FROM "inventory_lots" WHERE "offerId" = OLD."id")
       OR EXISTS (SELECT 1 FROM "stock_reservations" WHERE "offerId" = OLD."id")
       OR EXISTS (SELECT 1 FROM "stock_movements" WHERE "offerId" = OLD."id")
     ) THEN
    RAISE EXCEPTION 'A seller offer with inventory history cannot change seller store'
      USING ERRCODE = '23514',
            CONSTRAINT = 'seller_offers_store_immutable_when_inventoried';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "seller_offers_store_immutable_trg"
BEFORE UPDATE OF "storeId"
ON "seller_offers"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_prevent_offer_store_reassignment"();



-- Price tiers for one offer must not overlap. Locking the parent offer row
-- serializes concurrent tier writes for that offer.
CREATE FUNCTION "ghanadchi_prevent_overlapping_offer_price_tiers"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  PERFORM 1
    FROM "seller_offers"
   WHERE "id" = NEW."offerId"
   FOR UPDATE;

  IF EXISTS (
    SELECT 1
      FROM "offer_price_tiers" t
     WHERE t."offerId" = NEW."offerId"
       AND t."id" <> NEW."id"
       AND (NEW."maximumQuantity" IS NULL OR t."minimumQuantity" <= NEW."maximumQuantity")
       AND (t."maximumQuantity" IS NULL OR NEW."minimumQuantity" <= t."maximumQuantity")
  ) THEN
    RAISE EXCEPTION 'Price tier quantity ranges for one offer must not overlap'
      USING ERRCODE = '23514',
            CONSTRAINT = 'offer_price_tiers_no_overlap';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "offer_price_tiers_no_overlap_trg"
BEFORE INSERT OR UPDATE OF "offerId", "minimumQuantity", "maximumQuantity"
ON "offer_price_tiers"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_prevent_overlapping_offer_price_tiers"();



-- Reservation business identity and terminal states are immutable. A
-- reservation may transition only once from ACTIVE to a terminal state.
CREATE FUNCTION "ghanadchi_enforce_reservation_state_transition"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW."idempotencyKey" IS DISTINCT FROM OLD."idempotencyKey"
     OR NEW."quantity" IS DISTINCT FROM OLD."quantity"
     OR NEW."warehouseId" IS DISTINCT FROM OLD."warehouseId"
     OR NEW."offerId" IS DISTINCT FROM OLD."offerId"
     OR NEW."orderItemId" IS DISTINCT FROM OLD."orderItemId"
     OR NEW."referenceType" IS DISTINCT FROM OLD."referenceType"
     OR NEW."referenceId" IS DISTINCT FROM OLD."referenceId"
     OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt" THEN
    RAISE EXCEPTION 'Stock reservation identity and quantity fields are immutable'
      USING ERRCODE = '23514',
            CONSTRAINT = 'stock_reservations_identity_immutable';
  END IF;

  IF OLD."status" <> 'ACTIVE'
     AND NEW."expiresAt" IS DISTINCT FROM OLD."expiresAt" THEN
    RAISE EXCEPTION 'Expiration cannot be changed after a reservation becomes terminal'
      USING ERRCODE = '23514',
            CONSTRAINT = 'stock_reservations_terminal_expiration_immutable';
  END IF;

  IF NEW."status" IS NOT DISTINCT FROM OLD."status"
     AND (
       NEW."confirmedAt" IS DISTINCT FROM OLD."confirmedAt"
       OR NEW."releasedAt" IS DISTINCT FROM OLD."releasedAt"
     ) THEN
    RAISE EXCEPTION 'Reservation lifecycle timestamps may change only with a state transition'
      USING ERRCODE = '23514',
            CONSTRAINT = 'stock_reservations_lifecycle_timestamps_immutable';
  END IF;

  IF NEW."status" IS DISTINCT FROM OLD."status" THEN
    IF OLD."status" <> 'ACTIVE'
       OR NEW."status" NOT IN ('CONFIRMED', 'RELEASED', 'EXPIRED', 'CANCELLED') THEN
      RAISE EXCEPTION 'Invalid stock reservation state transition'
        USING ERRCODE = '23514',
              CONSTRAINT = 'stock_reservations_valid_state_transition';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "stock_reservations_state_transition_trg"
BEFORE UPDATE
ON "stock_reservations"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_enforce_reservation_state_transition"();

-- Inventory movements, allocations, and order status history are append-only
-- audit records. Corrections must be represented by compensating records.
CREATE FUNCTION "ghanadchi_reject_audit_record_mutation"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; create a compensating record instead', TG_TABLE_NAME
    USING ERRCODE = '23514',
          CONSTRAINT = 'audit_records_append_only';
END;
$$;

CREATE TRIGGER "stock_movements_append_only_trg"
BEFORE UPDATE OR DELETE
ON "stock_movements"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_reject_audit_record_mutation"();

CREATE TRIGGER "stock_reservation_allocations_append_only_trg"
BEFORE UPDATE OR DELETE
ON "stock_reservation_allocations"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_reject_audit_record_mutation"();

CREATE TRIGGER "order_status_history_append_only_trg"
BEFORE UPDATE OR DELETE
ON "order_status_history"
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_reject_audit_record_mutation"();



-- Aggregate reserved quantity must equal the sum of ACTIVE reservations.
-- This makes the reservation table the source of truth for reserved stock.
CREATE FUNCTION "ghanadchi_check_inventory_pair_reserved"(
  target_warehouse_id UUID,
  target_offer_id UUID
)
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  aggregate_reserved NUMERIC(14,3);
  active_reservations NUMERIC(30,3);
  level_exists BOOLEAN;
BEGIN
  PERFORM 1
    FROM "inventory_levels"
   WHERE "warehouseId" = target_warehouse_id
     AND "offerId" = target_offer_id
   FOR UPDATE;

  SELECT "reservedQuantity"
    INTO aggregate_reserved
    FROM "inventory_levels"
   WHERE "warehouseId" = target_warehouse_id
     AND "offerId" = target_offer_id;
  level_exists := FOUND;

  SELECT COALESCE(SUM("quantity"), 0)
    INTO active_reservations
    FROM "stock_reservations"
   WHERE "warehouseId" = target_warehouse_id
     AND "offerId" = target_offer_id
     AND "status" = 'ACTIVE';

  IF level_exists AND aggregate_reserved IS DISTINCT FROM active_reservations THEN
    RAISE EXCEPTION 'Inventory reserved quantity must equal the sum of active reservations'
      USING ERRCODE = '23514',
            CONSTRAINT = 'inventory_level_active_reservation_total_consistency';
  END IF;

  IF NOT level_exists AND active_reservations > 0 THEN
    RAISE EXCEPTION 'Active reservations require a matching inventory level'
      USING ERRCODE = '23514',
            CONSTRAINT = 'active_reservations_require_inventory_level';
  END IF;
END;
$$;

CREATE FUNCTION "ghanadchi_assert_inventory_reserved_total"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'inventory_levels' THEN
    IF TG_OP = 'INSERT' THEN
      PERFORM "ghanadchi_check_inventory_pair_reserved"(NEW."warehouseId", NEW."offerId");
    ELSIF TG_OP = 'DELETE' THEN
      PERFORM "ghanadchi_check_inventory_pair_reserved"(OLD."warehouseId", OLD."offerId");
    ELSE
      PERFORM "ghanadchi_check_inventory_pair_reserved"(NEW."warehouseId", NEW."offerId");
      IF OLD."warehouseId" IS DISTINCT FROM NEW."warehouseId"
         OR OLD."offerId" IS DISTINCT FROM NEW."offerId" THEN
        PERFORM "ghanadchi_check_inventory_pair_reserved"(OLD."warehouseId", OLD."offerId");
      END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'stock_reservations' THEN
    IF TG_OP = 'INSERT' THEN
      PERFORM "ghanadchi_check_inventory_pair_reserved"(NEW."warehouseId", NEW."offerId");
    ELSIF TG_OP = 'DELETE' THEN
      PERFORM "ghanadchi_check_inventory_pair_reserved"(OLD."warehouseId", OLD."offerId");
    ELSE
      PERFORM "ghanadchi_check_inventory_pair_reserved"(NEW."warehouseId", NEW."offerId");
      IF OLD."warehouseId" IS DISTINCT FROM NEW."warehouseId"
         OR OLD."offerId" IS DISTINCT FROM NEW."offerId" THEN
        PERFORM "ghanadchi_check_inventory_pair_reserved"(OLD."warehouseId", OLD."offerId");
      END IF;
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "inventory_levels_reserved_total_chk_trg"
AFTER INSERT OR UPDATE OR DELETE
ON "inventory_levels"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_assert_inventory_reserved_total"();

CREATE CONSTRAINT TRIGGER "stock_reservations_reserved_total_chk_trg"
AFTER INSERT OR UPDATE
ON "stock_reservations"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "ghanadchi_assert_inventory_reserved_total"();

