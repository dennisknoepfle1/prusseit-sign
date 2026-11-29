-- Pakete ausbauen: gespeicherte Paketauswahl je Kunde, Verknüpfung mit dem Kaufvertrag, Preise im Dashboard.
-- Ablauf: Der Verkäufer stellt am Anfang des Gesprächs im Konfigurator das Paket zusammen und speichert es (Kunde + Fahrzeug).
-- Beim Erstellen des Kaufvertrags wählt er das gespeicherte Paket aus: Es kommt als „Paketvereinbarung“ zum Unterschreiben
-- an den Vertrag und erscheint später in der Auslieferungscheckliste.

create table if not exists public.package_offers (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null default auth.uid() references public.profiles(id),
  customer_name text not null check (length(trim(customer_name)) > 0),
  vehicle text,
  cls text not null check (cls in ('klein','mittel','ober')),
  pack text not null check (pack in ('basis','plus','premium')),
  reg text,
  extras text[] not null default '{}',
  items jsonb not null default '[]',        -- Stand bei der Auswahl: [{k, t, d, price, inc, deliver}]
  pack_price numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  saving numeric(10,2) not null default 0,
  status text not null default 'open' check (status in ('open','linked','cancelled')),
  deal_id uuid references public.deals(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists package_offers_seller_idx on public.package_offers(seller_id, created_at desc);
create index if not exists package_offers_deal_idx on public.package_offers(deal_id);
alter table public.package_offers enable row level security;

-- Einmal mit einem Vertrag verknüpft, bleibt die Auswahl so, wie sie unterschrieben wurde.
create or replace function public.guard_package_offer() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  -- Lösen ist erlaubt (z. B. Vertrag storniert), der Inhalt bleibt aber, wie er unterschrieben wurde.
  if old.status = 'linked' and new.status = 'linked' and not public.is_admin() and (
       new.items is distinct from old.items or new.total is distinct from old.total or new.pack is distinct from old.pack
    or new.deal_id is distinct from old.deal_id) then
    raise exception 'Paket ist bereits mit einem Kaufvertrag verknüpft';
  end if;
  if new.seller_id is distinct from old.seller_id then raise exception 'Verkäufer ist fest'; end if;
  return new;
end $$;
revoke execute on function public.guard_package_offer() from public, anon, authenticated;
drop trigger if exists guard_package_offer on public.package_offers;
create trigger guard_package_offer before update on public.package_offers
  for each row execute function public.guard_package_offer();

drop policy if exists package_offers_read on public.package_offers;
create policy package_offers_read on public.package_offers for select to authenticated using (
  seller_id = auth.uid() or public.is_admin() or (deal_id is not null and public.can_deliver()));
drop policy if exists package_offers_insert on public.package_offers;
create policy package_offers_insert on public.package_offers for insert to authenticated with check (
  seller_id = auth.uid() and status = 'open' and deal_id is null and public.can_packages());
drop policy if exists package_offers_update on public.package_offers;
create policy package_offers_update on public.package_offers for update to authenticated
  using (seller_id = auth.uid() or public.is_admin())
  with check ((seller_id = auth.uid() or public.is_admin())
    and (deal_id is null or exists (select 1 from public.deals d where d.id = package_offers.deal_id
                                    and (d.seller_id = auth.uid() or public.is_admin()))));

-- Preise und Paketinhalte (eine Zeile). Leer = Standardwerte aus der App.
create table if not exists public.package_config (
  id boolean primary key default true check (id),
  data jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.package_config enable row level security;
drop policy if exists package_config_read on public.package_config;
create policy package_config_read on public.package_config for select to authenticated using (true);
drop policy if exists package_config_admin on public.package_config;
create policy package_config_admin on public.package_config for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
insert into public.package_config (id, data) values (true, null) on conflict (id) do nothing;
