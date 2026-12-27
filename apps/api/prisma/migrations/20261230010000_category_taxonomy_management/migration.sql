ALTER TABLE "categories"
  ADD COLUMN "nameEn" VARCHAR(160),
  ADD COLUMN "seoTitle" VARCHAR(200),
  ADD COLUMN "seoDescription" VARCHAR(320);

CREATE INDEX IF NOT EXISTS "categories_parentId_isActive_sortOrder_idx"
  ON "categories"("parentId", "isActive", "sortOrder");
