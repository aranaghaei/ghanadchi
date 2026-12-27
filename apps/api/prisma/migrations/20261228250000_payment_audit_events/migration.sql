CREATE TABLE "payment_audit_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "attemptId" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "action" VARCHAR(80) NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_audit_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_audit_events_attemptId_fkey"
    FOREIGN KEY ("attemptId") REFERENCES "payment_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_audit_events_actorUserId_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "payment_audit_events_attemptId_createdAt_idx" ON "payment_audit_events"("attemptId", "createdAt");
CREATE INDEX "payment_audit_events_actorUserId_createdAt_idx" ON "payment_audit_events"("actorUserId", "createdAt");

-- Audit records are immutable: even application bugs cannot rewrite history.
CREATE OR REPLACE FUNCTION prevent_payment_audit_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'payment audit events are append-only';
END;
$$;
CREATE TRIGGER payment_audit_events_no_update
BEFORE UPDATE OR DELETE ON "payment_audit_events"
FOR EACH ROW EXECUTE FUNCTION prevent_payment_audit_event_mutation();
REVOKE UPDATE, DELETE, TRUNCATE ON "payment_audit_events" FROM PUBLIC;
