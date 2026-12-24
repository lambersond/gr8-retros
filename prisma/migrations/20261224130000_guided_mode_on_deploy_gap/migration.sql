-- The previous migration ran before the code that goes with it was live (UTC
-- times below). Until then the old code still saved new boards, and boards whose
-- settings were reset, with Guided Mode off. This turns it on for those, and
-- leaves alone any board where it is turned off afterwards.
UPDATE "BoardSettings" SET "isGuidedModeEnabled" = true
WHERE NOT "isGuidedModeEnabled"
  AND "updatedAt" BETWEEN '2026-12-24 00:45:00' AND '2026-12-24 00:57:00';
