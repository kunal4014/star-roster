-- Roster database. Paste into Supabase > SQL Editor > Run.
create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  username text not null unique,
  role text not null default 'member' check (role in ('member','admin')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  emp_type text not null default 'Casual' check (emp_type in ('Casual','Permanent')),
  team text check (team in ('Hobart','ERT')),
  created_at timestamptz not null default now());

create table public.shifts(
  id uuid primary key default gen_random_uuid(),
  team text not null check (team in ('Hobart','ERT')),
  date date not null, start_time time not null, end_time time not null,
  note text, user_id uuid references public.profiles(id) on delete set null,
  open boolean not null default false,
  offered_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now());

create table public.claims(
  shift_id uuid references public.shifts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  primary key(shift_id,user_id));

create table public.availability(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  grid text[] not null default '{}',
  min_shifts int not null default 0 check (min_shifts>=0),
  max_shifts int not null default 0 check (max_shifts>=0),
  updated_at timestamptz not null default now());

-- helpers (security definer so policies can check status without recursion)
create function public.is_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and role='admin' and status='approved') $$;
create function public.is_approved() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and status='approved') $$;

-- every new account starts as a pending member; role/status can never come from the client
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare parts text[]; base text; u text; i int := 2;
begin
  parts := array_remove(regexp_split_to_array(lower(regexp_replace(coalesce(new.raw_user_meta_data->>'full_name',''),'[^a-zA-Z ]','','g')),'\s+'),'');
  base := case when coalesce(array_length(parts,1),0)>1 then left(parts[1],1)||parts[array_length(parts,1)]
               when coalesce(array_length(parts,1),0)=1 then parts[1] else 'user' end;
  u := base;
  while exists(select 1 from profiles where username=u) loop u := base||i; i := i+1; end loop;
  insert into profiles(id,full_name,username)
    values(new.id, coalesce(nullif(left(new.raw_user_meta_data->>'full_name',80),''),'New user'), u);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- offload / keep (members may only touch their own shift)
create function public.offload_shift(sid uuid) returns void language sql security definer set search_path=public as
$$ update shifts set open=true, offered_by=auth.uid() where id=sid and user_id=auth.uid() and is_approved() $$;
create function public.keep_shift(sid uuid) returns void language sql security definer set search_path=public as
$$ update shifts set open=false, offered_by=null where id=sid and user_id is not null and is_approved() and (user_id=auth.uid() or is_admin());
   delete from claims where shift_id=sid and is_approved() and exists(select 1 from shifts where id=sid and open=false) $$;
revoke all on function public.offload_shift(uuid), public.keep_shift(uuid) from public, anon;
grant execute on function public.offload_shift(uuid), public.keep_shift(uuid) to authenticated;

-- row level security: nothing is readable or writable unless a policy allows it
alter table profiles enable row level security;
alter table shifts enable row level security;
alter table claims enable row level security;
alter table availability enable row level security;

create policy "see self, admins see all, approved see approved" on profiles for select to authenticated
  using (id=auth.uid() or is_admin() or (is_approved() and status='approved'));
create policy "admin edits profiles" on profiles for update to authenticated using (is_admin()) with check (is_admin());

create policy "approved read shifts" on shifts for select to authenticated using (is_approved());
create policy "admin manages shifts" on shifts for all to authenticated using (is_admin()) with check (is_admin());

create policy "approved read claims" on claims for select to authenticated using (is_approved());
create policy "claim an open shift as yourself" on claims for insert to authenticated
  with check (user_id=auth.uid() and is_approved() and exists(
    select 1 from shifts s join profiles p on p.id=auth.uid()
    where s.id=claims.shift_id and s.open and p.team=s.team));
create policy "withdraw own claim or admin" on claims for delete to authenticated using (user_id=auth.uid() or is_admin());

create policy "read own availability or admin" on availability for select to authenticated using (user_id=auth.uid() or is_admin());
create policy "insert own availability" on availability for insert to authenticated with check (user_id=auth.uid() and is_approved());
create policy "update own availability" on availability for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and is_approved());

-- Data API privileges are separate from RLS policies. Keep grants limited to
-- signed-in users; RLS below controls which rows/actions each user can access.
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.shifts to authenticated;
grant select, insert, delete on public.claims to authenticated;
grant select, insert, update on public.availability to authenticated;

-- AFTER you create your own account on the site, make yourself the first admin (use your username):
-- update public.profiles set role='admin', status='approved' where username='kkumar';
