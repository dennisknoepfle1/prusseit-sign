-- Auslieferung öffnet sofort: Die Daten aus dem Kaufvertrag (Kunde, Fahrzeug, Zahlung) werden einmal
-- gelesen und in deals.kv gespeichert. Vorher hat das iPad bei jedem Öffnen das ganze PDF geladen
-- (3 bis 11 MB) und es ausgelesen. Bild-PDFs ohne Text (z. B. Marvins KVs) ergaben dabei leere Felder.
-- Außerdem: Doppeltippen während des Ladens legte mehrere offene Auslieferungen an (bis zu 31 je Vertrag).

alter table public.deals add column if not exists kv jsonb;

-- Speichern dürfen: Admin, der Verkäufer des Vertrags, und wer ausliefern darf (nur unterschriebene Verträge)
create or replace function public.set_deal_kv(p_deal uuid, p_kv jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_admin()
          or exists (select 1 from public.deals d where d.id = p_deal and d.seller_id = auth.uid())
          or (public.can_deliver() and public.deal_deliverable(p_deal::text))) then
    raise exception 'Kein Zugriff auf diesen Vertrag';
  end if;
  if p_kv is null or jsonb_typeof(p_kv) <> 'object' or length(p_kv::text) > 20000 then
    raise exception 'Ungültige Vertragsdaten';
  end if;
  update public.deals set kv = p_kv where id = p_deal;
end $$;
revoke execute on function public.set_deal_kv(uuid, jsonb) from public, anon;
grant execute on function public.set_deal_kv(uuid, jsonb) to authenticated;

-- Suche liefert die gespeicherten Vertragsdaten gleich mit (Rückgabetyp ändert sich: neu anlegen)
drop function if exists public.delivery_search(text);
create function public.delivery_search(q text) returns table (
  id uuid, contract_no text, vehicle text, customer_name text, signed_at timestamptz,
  seller_name text, original_path text, delivery_id uuid, delivery_status text, delivery_by text, delivered_at timestamptz, kv jsonb)
language plpgsql stable security definer set search_path = public as $$
declare t text := '%' || coalesce(trim(q), '') || '%';
begin
  if not public.can_deliver() then raise exception 'Kein Zugang zum Auslieferungsportal'; end if;
  return query
    select d.id, d.contract_no, d.vehicle, d.customer_name, d.signed_at,
           coalesce(p.full_name, p.email), d.original_path,
           x.id, x.status, coalesce(xp.full_name, xp.email), x.done_at, d.kv
    from public.deals d
    left join public.profiles p on p.id = d.seller_id
    left join lateral (select * from public.deliveries v where v.deal_id = d.id and v.status <> 'cancelled'
                       order by (v.status = 'done') desc, v.created_at desc limit 1) x on true
    left join public.profiles xp on xp.id = x.created_by
    where d.final_path is not null and d.status <> 'cancelled'
      and (coalesce(trim(q), '') = '' or d.customer_name ilike t or d.contract_no ilike t or d.vehicle ilike t
           or replace(d.contract_no, '#', '') = replace(trim(q), '#', ''))
    order by d.signed_at desc nulls last
    limit 2000;
end $$;
revoke execute on function public.delivery_search(text) from public, anon;
grant execute on function public.delivery_search(text) to authenticated;

-- Doppelte offene Auslieferungen aufräumen: je Vertrag und Person bleibt die zuletzt bearbeitete offen
update public.deliveries v set status = 'cancelled'
where v.status = 'open' and exists (
  select 1 from public.deliveries w
  where w.deal_id = v.deal_id and w.created_by = v.created_by and w.status = 'open' and w.id <> v.id
    and (w.updated_at, w.id) > (v.updated_at, v.id));

-- und ab jetzt höchstens eine offene je Vertrag und Person
create unique index if not exists deliveries_one_open_per_user on public.deliveries(deal_id, created_by) where status = 'open';
