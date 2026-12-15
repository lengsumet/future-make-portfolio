-- Daily cap on "continue this chat" emails per requester address (see ChatLinkSend).
-- CreateTable
CREATE TABLE "ChatLinkSend" (
    "id" SERIAL NOT NULL,
    "ipHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatLinkSend_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChatLinkSend_ipHash_createdAt_idx" ON "ChatLinkSend"("ipHash", "createdAt");

-- CreateIndex
CREATE INDEX "ChatLinkSend_createdAt_idx" ON "ChatLinkSend"("createdAt");

