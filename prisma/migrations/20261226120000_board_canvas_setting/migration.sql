-- AlterTable
ALTER TABLE "BoardSettings" ADD COLUMN     "isCanvasEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "canvasAnonymous" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Card" ADD COLUMN     "isAnonymous" BOOLEAN NOT NULL DEFAULT false;

-- Boards that were made as a canvas, so that they can come back to it.
UPDATE "BoardSettings" SET "isCanvasEnabled" = true WHERE "isCanvas";
