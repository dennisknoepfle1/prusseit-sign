-- Neue Sparte „Pakete“ (pakete.html): Kunden-Startseite mit Basis / Plus / Premium und Konfigurator für Verkäufer.
-- Zugang pro Konto wie bei „Auslieferung“: Dennis schaltet im Dashboard frei. Admins haben immer Zugang.
-- Die Sparte speichert (noch) nichts in der Datenbank, die Migration regelt nur den Zugang.

alter table public.profiles add column if not exists can_packages boolean not null default false;
alter table public.access_invites add column if not exists can_packages boolean not null default false;

-- Nur Admins (oder der Server) ändern Zugänge, auch nicht am eigenen Profil.
create or replace function public.guard_profile_access() returns trigger
language plpgsql set search_path = public as $$
begin
  if (new.can_sign is distinct from old.can_sign or new.can_deliver is distinct from old.can_deliver
      or new.can_packages is distinct from old.can_packages)
     and not public.is_admin() and current_user not in ('postgres','service_role','supabase_admin') then
    raise exception 'Zugänge ändern nur Admins';
  end if;
  return new;
end $$;
revoke execute on function public.guard_profile_access() from public, anon, authenticated;

-- Registrierung: freigegebene Adressen dürfen sich auch mit nur „Pakete“ registrieren.
create or replace function public.check_signup_domain() returns trigger
language plpgsql security definer set search_path = public as $$
declare mail text := lower(new.email);
begin
  if not (mail like '%@autowelt-prusseit.de' or mail = 'dennis.knoepfle@prusseit-group.de'
          or exists (select 1 from public.access_invites i where i.email = mail and (i.can_sign or i.can_deliver or i.can_packages))) then
    raise exception 'Registrierung nur mit einer @autowelt-prusseit.de-Adresse möglich';
  end if;
  return new;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare mail text := lower(new.email); inv public.access_invites;
begin
  select * into inv from public.access_invites where email = mail;
  insert into public.profiles (id, email, full_name, role, can_sign, can_deliver, can_packages)
  values (new.id, mail, coalesce(new.raw_user_meta_data->>'full_name', inv.full_name),
          case when mail = 'dennis.knoepfle@prusseit-group.de' then 'admin' else 'seller' end,
          coalesce(inv.can_sign, mail like '%@autowelt-prusseit.de' or mail = 'dennis.knoepfle@prusseit-group.de'),
          coalesce(inv.can_deliver, mail = 'dennis.knoepfle@prusseit-group.de'),
          coalesce(inv.can_packages, mail = 'dennis.knoepfle@prusseit-group.de'));
  return new;
end $$;

create or replace function public.can_packages() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and (p.role = 'admin' or p.can_packages));
$$;
revoke execute on function public.can_packages() from public, anon;
grant execute on function public.can_packages() to authenticated;

-- Admin: Zugang eines Kontos setzen (neue Variante mit Pakete; die alte mit drei Werten bleibt für ältere App-Stände).
create or replace function public.set_access(p_user uuid, p_sign boolean, p_deliver boolean, p_packages boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur für Admins'; end if;
  update public.profiles set can_sign = p_sign, can_deliver = p_deliver, can_packages = p_packages
   where id = p_user and role <> 'admin';
end $$;
revoke execute on function public.set_access(uuid, boolean, boolean, boolean) from public, anon;
grant execute on function public.set_access(uuid, boolean, boolean, boolean) to authenticated;
