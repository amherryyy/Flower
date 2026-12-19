create table if not exists public.dashboard_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  detail text not null default '' check (char_length(detail) <= 500),
  status text not null default 'active' check (status in ('active', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.dashboard_items enable row level security;
create policy "Users read their own dashboard items" on public.dashboard_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their own dashboard items" on public.dashboard_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their own dashboard items" on public.dashboard_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their own dashboard items" on public.dashboard_items for delete to authenticated using ((select auth.uid()) = user_id);
create index if not exists dashboard_items_user_status_created_idx on public.dashboard_items (user_id, status, created_at desc);
