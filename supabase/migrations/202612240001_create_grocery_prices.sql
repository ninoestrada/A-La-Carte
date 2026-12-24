-- À La Carte's grocery price tables.
-- Stores prices collected from BLS and Open Prices.

create table public.bls_grocery_prices (
  series_id text not null,
  ingredient_name text not null,
  price_month date not null,
  price numeric not null check (price > 0),
  quantity numeric not null check (quantity > 0),
  unit text not null check (unit in ('g', 'ml', 'unit')),
  unit_price numeric generated always as (price / quantity) stored,
  currency text not null default 'USD' check (currency = 'USD'),
  collected_at timestamptz not null default now(),

  primary key (series_id, price_month),
  check (extract(day from price_month) = 1)
);

create table public.open_grocery_prices (
  source_id bigint not null,
  ingredient_name text not null,
  category_tag text not null,
  product_name text,
  store_name text,
  observed_on date not null,
  price numeric not null check (price > 0),
  quantity numeric not null check (quantity > 0),
  unit text not null check (unit in ('g', 'ml', 'unit')),
  unit_price numeric generated always as (price / quantity) stored,
  currency text not null default 'USD' check (currency = 'USD'),
  collected_at timestamptz not null default now(),

  primary key (source_id, ingredient_name)
);

create index bls_grocery_prices_ingredient_idx
  on public.bls_grocery_prices (ingredient_name, price_month desc);

create index open_grocery_prices_ingredient_idx
  on public.open_grocery_prices (ingredient_name, observed_on desc);

alter table public.bls_grocery_prices enable row level security;
alter table public.open_grocery_prices enable row level security;

revoke all on public.bls_grocery_prices from anon, authenticated;
revoke all on public.open_grocery_prices from anon, authenticated;

grant select, insert, update on public.bls_grocery_prices to service_role;
grant select, insert, update on public.open_grocery_prices to service_role;