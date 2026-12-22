create table public.site_theme (
  id boolean primary key default true check (id),
  theme_id text not null default 'default'
    check (char_length(theme_id) between 1 and 64 and theme_id ~ '^[a-z0-9-]+$')
);

insert into public.site_theme (id, theme_id) values (true, 'default');

alter table public.site_theme enable row level security;
revoke all on public.site_theme from anon, authenticated;
grant select on public.site_theme to anon, authenticated;
grant update (theme_id) on public.site_theme to authenticated;

create policy "Visitors can read the active theme"
  on public.site_theme for select
  to anon, authenticated
  using (true);

create policy "Theme administrators can update the active theme"
  on public.site_theme for update
  to authenticated
  using ((select auth.jwt()) -> 'app_metadata' -> 'meowtube_theme_admin' = 'true'::jsonb)
  with check ((select auth.jwt()) -> 'app_metadata' -> 'meowtube_theme_admin' = 'true'::jsonb);
