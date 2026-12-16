-- Visitor location on page events (country already existed, unused). Additive: old code keeps working.
-- AlterTable
ALTER TABLE "PageEvent" ADD COLUMN     "city" TEXT,
ADD COLUMN     "region" TEXT;

-- CreateIndex
CREATE INDEX "PageEvent_eventType_createdAt_idx" ON "PageEvent"("eventType", "createdAt");

