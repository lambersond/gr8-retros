-- AlterTable
ALTER TABLE "BoardSettings" ADD COLUMN "isCanvas" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Card" ADD COLUMN "canvasX" INTEGER, ADD COLUMN "canvasY" INTEGER;

-- AlterTable
ALTER TABLE "CardGroup" ADD COLUMN "canvasX" INTEGER, ADD COLUMN "canvasY" INTEGER;
