-- Ensure danieldamasco8@gmail.com is always assigned the admin role on signup and immediately promoted
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, role, updated_at)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    ),
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture',
      ''
    ),
    case
      when lower(coalesce(new.email, '')) = 'danieldamasco8@gmail.com' then 'admin'
      else 'customer'
    end,
    timezone('utc', now())
  )
  on conflict (id) do update
  set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    avatar_url = coalesce(nullif(excluded.avatar_url, ''), public.profiles.avatar_url),
    role = case
      when lower(coalesce(excluded.email, '')) = 'danieldamasco8@gmail.com' then 'admin'
      else public.profiles.role
    end,
    updated_at = timezone('utc', now());

  return new;
end;
$$;

update public.profiles
set role = 'admin', updated_at = timezone('utc', now())
where lower(email) = 'danieldamasco8@gmail.com';
