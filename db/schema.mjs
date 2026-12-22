// Idempotent schema, shared by the build script and the running site
export const schema = `
-- Idempotent schema. Runs on every build and on the first request of a new version

create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists admins (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

-- team: the owner (ADMIN_EMAIL) can do everything, invited members only the ticked sections
alter table admins alter column password_hash drop not null;
alter table admins add column if not exists is_owner boolean not null default false;
alter table admins add column if not exists perms text[] not null default '{}';
alter table admins add column if not exists name text not null default '';
create table if not exists admin_invites (
  id text primary key,                 -- sha256 of the token in the link
  admin_id uuid not null references admins(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists login_challenges (
  id text primary key,                 -- sha256 of the cookie value
  admin_id uuid not null references admins(id) on delete cascade,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null
);

create table if not exists sessions (
  id text primary key,                 -- sha256 of the cookie value
  admin_id uuid not null references admins(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists rate_limits (
  key text primary key,
  count int not null,
  reset_at timestamptz not null
);

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  i18n jsonb not null,
  price_kzt int not null check (price_kzt >= 0),
  sort int not null default 0,
  published boolean not null default true
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  service_slug text not null,
  i18n jsonb not null,
  image_url text not null,
  image_w int not null default 1900,
  image_h int not null default 910,
  tech text[] not null default '{}',
  url text not null default '',
  sort int not null default 0,
  published boolean not null default true
);

-- optional text-free frame for the first screen
alter table projects add column if not exists cover_url text not null default '';
-- light 16:10 picture of the top of the site for lists; empty means "use image_url"
alter table projects add column if not exists thumb_url text not null default '';
create or replace function projects_thumb_reset() returns trigger language plpgsql as $$
begin
  if new.image_url is distinct from old.image_url and new.thumb_url = old.thumb_url then new.thumb_url := ''; end if;
  return new;
end $$;
drop trigger if exists projects_thumb_reset on projects;
create trigger projects_thumb_reset before update on projects for each row execute function projects_thumb_reset();

-- FAQ and advantages share one shape
create table if not exists content_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('faq', 'advantage')),
  i18n jsonb not null,
  sort int not null default 0,
  published boolean not null default true
);

create table if not exists socials (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  icon text not null,
  url text not null default '',
  sort int not null default 0,
  published boolean not null default false
);

create table if not exists payment_methods (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  value text not null,
  note text not null default '',
  sort int not null default 0,
  published boolean not null default true
);

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,          -- digits only
  email text not null default '',
  created_at timestamptz not null default now()
);

create sequence if not exists order_number_seq start 1001;

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default 'PX-' || nextval('order_number_seq'),
  client_id uuid not null references clients(id) on delete cascade,
  service_slug text not null,
  service_title text not null,
  name text not null,
  phone text not null,
  email text not null default '',
  description text not null,
  budget text not null default '',
  contact_method text not null,
  locale text not null,
  email_consent boolean not null default false,
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'waiting', 'agreement', 'done', 'cancelled')),
  payment_visible boolean not null default false,
  chat_rev int not null default 1,     -- raise to revoke the old client link
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_created_idx on orders (created_at desc);
create index if not exists orders_status_idx on orders (status);
create index if not exists orders_client_idx on orders (client_id);

create table if not exists order_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders(id) on delete cascade,
  sender text not null check (sender in ('client', 'admin')),
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_order_idx on messages (order_id, id);
create index if not exists messages_unread_idx on messages (order_id) where read_at is null;

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  rating int not null check (rating between 1 and 5),
  body text not null,
  locale text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id bigint generated always as identity primary key,
  kind text not null,
  data jsonb not null default '{}',
  order_id uuid references orders(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table if not exists events (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists email_log (
  id bigint generated always as identity primary key,
  kind text not null,
  recipient text not null,
  subject text not null,
  html text,                           -- null for login codes, they are never stored
  body text,
  order_id uuid references orders(id) on delete cascade,
  status text not null check (status in ('sent', 'failed')),
  error text,
  created_at timestamptz not null default now()
);
create index if not exists email_log_order_idx on email_log (order_id, kind, created_at desc);

create table if not exists meta (
  key text primary key,
  value text not null
);

-- client accounts: Email confirmed with a one-time code, no password
create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  locale text not null default 'ru',
  news boolean not null default false,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);
alter table orders add column if not exists quiz jsonb not null default '[]'::jsonb;
alter table clients add column if not exists account_id uuid references accounts(id) on delete set null;
create index if not exists clients_account_idx on clients (account_id);

create table if not exists account_challenges (
  id text primary key,                 -- sha256 of the cookie value
  email text not null,
  purpose text not null check (purpose in ('register', 'login')),
  order_id uuid references orders(id) on delete cascade,
  news boolean not null default false,
  locale text not null default 'ru',
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null
);

-- sign-in with a password (scrypt) or with Google, besides the code from the letter
alter table accounts add column if not exists password_hash text;
alter table accounts add column if not exists google_sub text;
alter table account_challenges drop constraint if exists account_challenges_purpose_check;
alter table account_challenges add constraint account_challenges_purpose_check check (purpose in ('register', 'login', 'reset'));
-- the Email is confirmed (code or Google), the password is not chosen yet: no account exists until it is
create table if not exists account_grants (
  id text primary key,                 -- sha256 of the cookie value
  kind text not null check (kind in ('signup', 'reset')),
  email text not null,
  google_sub text,
  news boolean not null default false,
  locale text not null default 'ru',
  expires_at timestamptz not null
);
create unique index if not exists accounts_google_sub on accounts (google_sub) where google_sub is not null;
create table if not exists account_sessions (
  id text primary key,                 -- sha256 of the cookie value
  account_id uuid not null references accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists newsletters (
  id bigint generated always as identity primary key,
  subject text not null,
  body text not null,
  recipients int not null default 0,
  sent int not null default 0,
  failed int not null default 0,
  created_at timestamptz not null default now()
);

-- Supabase exposes the public schema over REST. Row level security with no
-- policies closes that door; the server connects as the owner and is unaffected
do $$
declare t text;
begin
  foreach t in array array['settings','admins','login_challenges','sessions','rate_limits','services','projects',
    'content_items','socials','payment_methods','clients','orders','order_notes','messages','reviews',
    'notifications','events','email_log','meta','accounts','account_challenges','account_sessions','newsletters','admin_invites','account_grants']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;
`;
