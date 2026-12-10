-- Step 47 (owner, 2026-12-10): a third on-foot type, "Hybrid", for outings that mix walking and running. Its own
-- migration because a new enum value can't be used in the transaction that adds it; 20261210124012_sprint_limits gives
-- it run's capture_config row and the new sprint limits.
alter type public.activity_type add value if not exists 'hybrid' after 'run';
