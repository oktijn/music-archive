create table profiles (
  id text primary key references "user"(id) on delete cascade,
  username text not null unique check(username ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null default '', picture text, bio text not null default '',
  private boolean not null default false, followers boolean not null default true,
  following boolean not null default true, stats_user text,
  room jsonb, modules text[] not null default '{vector,listening,game,notes,profile}',
  revision integer not null default 1, score jsonb, imported boolean not null default false,
  check(modules[cardinality(modules)]='profile')
);
create function new_profile() returns trigger language plpgsql as $$
begin
  insert into profiles(id,username) values(new.id,lower(new.name));
  return new;
end $$;
create trigger profile_created after insert on "user" for each row execute function new_profile();

-- Immutable metadata. Corrections change one copy's reference, never a different listener's copy.
create table albums (
  id text primary key, artist text not null, title text not null, kind text, release_year integer,
  group_id uuid, genres text[] not null, styles text[] not null
);
create index albums_group on albums(group_id);
create table editions (
  id text primary key, album_id text not null references albums, release_id uuid, discogs_id text,
  edition_year integer, labels text[] not null, artwork text
);
create index editions_album on editions(album_id);
create table entries (
  id text primary key, owner text not null references profiles on delete cascade, edition text not null references editions,
  status text not null check(status in ('Owned','Wishlist')), format text, acquired date,
  euros numeric(15,2) check(euros>=0), deleted_at timestamptz, position bigint generated always as identity,
  notes jsonb not null default '{}', enrichment jsonb, cover bytea, cover_version text
);
create index entries_owner on entries(owner,position);
create index entries_edition on entries(edition);
create table imports (hash text primary key, owner text unique references profiles on delete set null, imported_at timestamptz default now());

create table relationships (
  actor text references profiles on delete cascade, target text references profiles on delete cascade,
  kind text check(kind in ('follow','like','block')), created timestamptz default now(),
  primary key(actor,target,kind),check(actor<>target)
);
create index relationships_target on relationships(target,kind,actor);
create table reports (
  id bigint generated always as identity primary key, actor text references profiles on delete cascade,
  target text references profiles on delete cascade, reason text not null, details text not null,
  created timestamptz not null default now(),check(actor<>target)
);
create table throttles (key text primary key, until_at timestamptz not null, hits integer not null);
create table reward_policies (source text primary key, enabled boolean not null default false, amount integer);
create table ledger (
  id bigint generated always as identity primary key, owner text not null references profiles on delete cascade,
  source text not null references reward_policies, event text not null, amount integer not null,
  reversal bigint unique references ledger, created timestamptz not null default now(),unique(owner,source,event)
);
create table inventory (
  owner text references profiles on delete cascade, item text not null, granted timestamptz default now(),primary key(owner,item)
);
create function discard_unused_metadata() returns void language plpgsql as $$
begin
  delete from editions d where not exists(select 1 from entries where edition=d.id);
  delete from albums a where not exists(select 1 from editions where album_id=a.id);
end $$;
