-- À La Carte's grocery price read permissions.
-- Allows public access to the grocery prices used in recipe cost estimates.

grant select (
  series_id,
  ingredient_name,
  price_month,
  unit,
  unit_price
) on public.bls_grocery_prices to anon, authenticated;

grant select (
  source_id,
  ingredient_name,
  observed_on,
  unit,
  unit_price
) on public.open_grocery_prices to anon, authenticated;

create policy "Allow public grocery price reads"
  on public.bls_grocery_prices
  for select
  to anon, authenticated
  using (true);

create policy "Allow public grocery price reads"
  on public.open_grocery_prices
  for select
  to anon, authenticated
  using (true);
