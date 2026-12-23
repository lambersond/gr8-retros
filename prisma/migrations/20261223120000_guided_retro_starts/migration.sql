-- CreateTable
CREATE TABLE "GuidedRetroStart" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "freeNumber" INTEGER,
    "boardId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuidedRetroStart_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GuidedRetroStart_boardId_startedAt_idx" ON "GuidedRetroStart"("boardId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "GuidedRetroStart_userId_freeNumber_key" ON "GuidedRetroStart"("userId", "freeNumber");

-- AddForeignKey
ALTER TABLE "GuidedRetroStart" ADD CONSTRAINT "GuidedRetroStart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

