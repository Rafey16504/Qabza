-- RLS, grants and the signup trigger for public.profiles.
begin;
select plan(20);

-- The trigger runs as the auth server's role (supabase_auth_admin); the test role can't assume it, so check its grants.
select ok(
  has_function_privilege('supabase_auth_admin', 'private.handle_new_user()', 'execute')
    and has_schema_privilege('supabase_auth_admin', 'private', 'usage')
    and has_column_privilege('supabase_auth_admin', 'public.profiles', 'id', 'insert'),
  'auth server role can run the signup trigger'
);
select ok(
  not has_column_privilege('supabase_auth_admin', 'public.profiles', 'display_name', 'insert')
    and not has_table_privilege('supabase_auth_admin', 'public.profiles', 'select,update,delete'),
  'auth server role can only insert profile ids'
);
select ok(
  not has_function_privilege('authenticated', 'private.handle_new_user()', 'execute')
    and not has_function_privilege('anon', 'private.handle_new_user()', 'execute')
    and not has_schema_privilege('anon', 'private', 'usage'),
  'clients cannot run the trigger function; anon cannot reach the private schema'
);

-- Two players. Inserting into auth.users fires the signup trigger.
insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test');

select results_eq(
  $$select count(*)::int from public.profiles
    where id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222')$$,
  array[2],
  'signup trigger creates one profile per user'
);
select is(
  (select display_name from public.profiles where id = '11111111-1111-4111-8111-111111111111'),
  null,
  'new profile starts without a display name'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'RLS is enabled on profiles'
);
select ok(
  (select prosecdef = false from pg_proc where oid = 'private.handle_new_user()'::regprocedure),
  'signup trigger function is security invoker'
);

-- anon gets nothing.
set local role anon;
select throws_ok(
  'select * from public.profiles',
  '42501',
  null,
  'anon cannot read profiles'
);
select throws_ok(
  $$update public.profiles set display_name = 'x'$$,
  '42501',
  null,
  'anon cannot update profiles'
);
reset role;

-- Signed in as Alice.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select results_eq(
  'select id from public.profiles',
  $$values ('11111111-1111-4111-8111-111111111111'::uuid)$$,
  'a player sees only their own profile'
);

select lives_ok(
  $$update public.profiles set display_name = 'Alice' where id = '11111111-1111-4111-8111-111111111111'$$,
  'a player can update their own display name'
);
select is(
  (select display_name from public.profiles where id = '11111111-1111-4111-8111-111111111111'),
  'Alice',
  'own display name was updated'
);

select is_empty(
  $$update public.profiles set display_name = 'Hacked' where id = '22222222-2222-4222-8222-222222222222' returning id$$,
  'updating another player''s profile affects no rows'
);

select throws_ok(
  $$update public.profiles set id = '22222222-2222-4222-8222-222222222222' where id = '11111111-1111-4111-8111-111111111111'$$,
  '42501',
  null,
  'a player cannot change the profile id'
);
select throws_ok(
  $$update public.profiles set created_at = now() - interval '1 year'$$,
  '42501',
  null,
  'a player cannot change created_at'
);
select throws_ok(
  $$insert into public.profiles (id) values ('33333333-3333-4333-8333-333333333333')$$,
  '42501',
  null,
  'a player cannot insert profiles'
);
select throws_ok(
  $$delete from public.profiles where id = '11111111-1111-4111-8111-111111111111'$$,
  '42501',
  null,
  'a player cannot delete profiles'
);
select throws_ok(
  $$update public.profiles set display_name = '' where id = '11111111-1111-4111-8111-111111111111'$$,
  '23514',
  null,
  'an empty display name is rejected'
);
reset role;

-- Bob's profile is untouched, and deleting the auth user removes the profile.
select is(
  (select display_name from public.profiles where id = '22222222-2222-4222-8222-222222222222'),
  null,
  'another player''s profile was not changed'
);
delete from auth.users where id = '22222222-2222-4222-8222-222222222222';
select is_empty(
  $$select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222222'$$,
  'deleting the auth user cascades to the profile'
);

select * from finish();
rollback;
