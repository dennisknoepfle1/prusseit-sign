-- Auslieferung für Verträge anderer Verkäufer: Die Prüfung "Vertrag ist unterschrieben"
-- lief bisher als Unterabfrage auf deals und damit unter deren RLS (nur der eigene Verkäufer
-- oder ein Admin sieht den Vertrag). Für alle anderen Auslieferer war der Vertrag unsichtbar:
-- Anlegen der Auslieferung scheiterte mit "new row violates row-level security policy"
-- und der Kaufvertrag (original.pdf) ließ sich nicht laden.
-- Lösung: Prüfung in eine security-definer-Funktion, die nur true/false zurückgibt.

create or replace function public.deal_deliverable(p_deal text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.deals d
                 where d.id::text = p_deal and d.final_path is not null and d.status <> 'cancelled');
$$;
revoke execute on function public.deal_deliverable(text) from public, anon;
grant execute on function public.deal_deliverable(text) to authenticated;

drop policy if exists deliveries_insert on public.deliveries;
create policy deliveries_insert on public.deliveries for insert to authenticated with check (
  created_by = auth.uid() and status = 'open' and public.can_deliver()
  and public.deal_deliverable(deal_id::text));

drop policy if exists contracts_delivery_read on storage.objects;
create policy contracts_delivery_read on storage.objects for select to authenticated using (
  bucket_id = 'contracts' and public.can_deliver() and (
    (storage.filename(name) = 'original.pdf'
       and public.deal_deliverable((storage.foldername(name))[1]))
    or ((storage.foldername(name))[2] = 'auslieferung' and exists (select 1 from public.deliveries v
       where v.deal_id::text = (storage.foldername(name))[1] and starts_with(storage.filename(name), v.id::text)
         and (v.created_by = auth.uid() or public.is_admin()
              or exists (select 1 from public.deals d where d.id = v.deal_id and d.seller_id = auth.uid()))))));
