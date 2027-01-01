-- Non-destructive: adds notifications and support ticket tables.
CREATE TABLE "notifications" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "organizationId" UUID,
  "type" VARCHAR(60) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "body" TEXT,
  "link" VARCHAR(500),
  "data" JSONB NOT NULL DEFAULT '{}',
  "readAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "notifications_userId_readAt_createdAt_idx" ON "notifications"("userId", "readAt", "createdAt");
CREATE INDEX "notifications_organizationId_idx" ON "notifications"("organizationId");

CREATE TABLE "support_tickets" (
  "id" UUID NOT NULL,
  "ticketNumber" VARCHAR(40) NOT NULL,
  "audience" VARCHAR(16) NOT NULL,
  "createdByUserId" UUID NOT NULL,
  "organizationId" UUID,
  "storeId" UUID,
  "orderId" UUID,
  "category" VARCHAR(40) NOT NULL,
  "priority" VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
  "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
  "subject" VARCHAR(200) NOT NULL,
  "lastMessageAt" TIMESTAMPTZ(3),
  "closedAt" TIMESTAMPTZ(3),
  "closedByUserId" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "support_tickets_ticketNumber_key" ON "support_tickets"("ticketNumber");
CREATE INDEX "support_tickets_createdByUserId_createdAt_idx" ON "support_tickets"("createdByUserId", "createdAt");
CREATE INDEX "support_tickets_organizationId_createdAt_idx" ON "support_tickets"("organizationId", "createdAt");
CREATE INDEX "support_tickets_storeId_createdAt_idx" ON "support_tickets"("storeId", "createdAt");
CREATE INDEX "support_tickets_audience_status_createdAt_idx" ON "support_tickets"("audience", "status", "createdAt");

CREATE TABLE "support_ticket_messages" (
  "id" UUID NOT NULL,
  "ticketId" UUID NOT NULL,
  "authorUserId" UUID NOT NULL,
  "authorRole" VARCHAR(16) NOT NULL,
  "body" TEXT NOT NULL,
  "isInternal" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "support_ticket_messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "support_ticket_messages_ticketId_createdAt_idx" ON "support_ticket_messages"("ticketId", "createdAt");

CREATE TABLE "support_ticket_attachments" (
  "id" UUID NOT NULL,
  "ticketId" UUID NOT NULL,
  "messageId" UUID NOT NULL,
  "uploadedByUserId" UUID NOT NULL,
  "fileName" VARCHAR(255) NOT NULL,
  "mimeType" VARCHAR(150) NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "storageKey" VARCHAR(1000) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "support_ticket_attachments_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "support_ticket_attachments_ticketId_idx" ON "support_ticket_attachments"("ticketId");
CREATE INDEX "support_ticket_attachments_messageId_idx" ON "support_ticket_attachments"("messageId");

ALTER TABLE "support_ticket_messages" ADD CONSTRAINT "support_ticket_messages_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "support_ticket_attachments" ADD CONSTRAINT "support_ticket_attachments_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "support_ticket_attachments" ADD CONSTRAINT "support_ticket_attachments_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "support_ticket_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
