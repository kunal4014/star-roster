-- Add team assignments to an existing Star Roster database.
-- Run once in Supabase Dashboard > SQL Editor > Run.
alter table public.profiles
  add column if not exists team text check (team in ('Hobart','ERT'));

-- Staff may volunteer only for open shifts in their assigned operation.
drop policy if exists "claim an open shift as yourself" on public.claims;
create policy "claim an open shift as yourself" on public.claims for insert to authenticated
  with check (
    user_id=auth.uid()
    and is_approved()
    and exists(
      select 1
      from public.shifts s
      join public.profiles p on p.id=auth.uid()
      where s.id=claims.shift_id
        and s.open
        and p.team=s.team
    )
  );
