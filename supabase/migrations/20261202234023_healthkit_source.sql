-- Step 29: HealthKit (iOS) as a second watch-import source. Its own migration because a new enum value can't be used
-- in the transaction that adds it (the trusted apps follow in the next migration). import_activity and
-- upload_activity already work for any source other than 'phone'.

alter type public.activity_source add value if not exists 'healthkit';
