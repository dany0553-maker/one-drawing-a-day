-- המחברת: עדכון 2 (צורה וצבע לכל משתתף).
-- מדביקים ב-SQL Editor ולוחצים Run. לא נוגע בציורים, בחשבונות או בתגובות הקיימים.

alter table public.profiles add column if not exists shape text;
alter table public.profiles add column if not exists color text;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, start_date, shape, color)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', ''),
    case when new.raw_user_meta_data->>'start_date' ~ '^\d{4}-\d{2}-\d{2}$'
         then (new.raw_user_meta_data->>'start_date')::date end,
    case when new.raw_user_meta_data->>'shape' in ('tri','circ','dia','half','sq','zig')
         then new.raw_user_meta_data->>'shape' end,
    case when new.raw_user_meta_data->>'color' ~ '^#[0-9a-fA-F]{6}$'
         then new.raw_user_meta_data->>'color' end
  );
  return new;
end;
$$;
