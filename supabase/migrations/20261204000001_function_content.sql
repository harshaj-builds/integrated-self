-- Group 3: wheel and function detail content (docs/spec.md "Wheel and function detail: copy rules").

-- One row per function: tagline under the title and the "Healthy expression" list.
create table public.function_content (
  function public.function_code primary key,
  tagline text not null,
  healthy text[] not null default '{}',
  is_sample boolean not null default false
);

-- One row per function in a stack position (64 rows; each pair belongs to two types).
-- summary: the line on All eight functions. watch_for: "Watch for, as your <role>".
-- why: "Why a <role>" on the not-measured screen; "{type}" is replaced with the user's type.
create table public.role_content (
  function public.function_code not null,
  position smallint not null check (position between 1 and 8),
  summary text not null,
  watch_for text[] not null default '{}',
  why text,
  is_sample boolean not null default false,
  primary key (function, position)
);

alter table public.function_content enable row level security;
alter table public.role_content enable row level security;
revoke all on public.function_content from anon, authenticated;
revoke all on public.role_content from anon, authenticated;
grant select on public.function_content to authenticated;
grant select on public.role_content to authenticated;
create policy function_content_select on public.function_content for select to authenticated using (true);
create policy role_content_select on public.role_content for select to authenticated using (true);

-- New tunables.
update public.app_config set values = values || '{"practiceUpNextCount":2,"practiceUnlocksCount":2}'::jsonb where id = 1;
