-- Demo account flag and the experiments short_title rule.

-- users.is_demo marks the one demo account (screenshot comparisons, App Review).
-- Only the server can set it: client writes keep the old value (false on insert).
alter table public.users add column is_demo boolean not null default false;

create function public.users_keep_is_demo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    new.is_demo = case when tg_op = 'UPDATE' then old.is_demo else false end;
  end if;
  return new;
end $$;
create trigger users_keep_is_demo before insert or update on public.users
  for each row execute function public.users_keep_is_demo();

-- short_title: the experiment as a short imperative title, used on the Practice tab
-- ("This week", "Done before"). Sentence case, 50 characters or fewer, no trailing period.
-- Required for real content (is_sample = false); the database rejects an import without it.
alter table public.experiments add column short_title text;
alter table public.experiments add constraint experiments_short_title_format check (
  short_title is null or (char_length(short_title) between 1 and 50 and short_title ~ '^[A-Z]' and short_title !~ '\.\s*$')
);
alter table public.experiments add constraint experiments_short_title_required check (is_sample or short_title is not null);
