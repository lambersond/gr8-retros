-- AlterTable
ALTER TABLE "BoardSettings" ALTER COLUMN "isGuidedModeEnabled" SET DEFAULT true;

-- Boards that exist already get it too. Off was the default, so a board that
-- never touched the setting can't be told from one that turned it off again.
UPDATE "BoardSettings" SET "isGuidedModeEnabled" = true WHERE NOT "isGuidedModeEnabled";
