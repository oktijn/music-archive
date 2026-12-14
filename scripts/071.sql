-- Fail the transaction on incompatible existing names. Never rename a profile automatically.
alter table profiles drop constraint profiles_username_check;
alter table profiles add constraint profiles_username_check
  check (username collate "C" ~ '^[a-z0-9_-]{3,24}$');

-- Better Auth remains the authority for validation and token consumption.
-- Keep only short-lived message receipts so an expired link can be distinguished from a replay.
create table auth_links (
  fingerprint text primary key,
  kind text not null check (kind in ('verify','reset')),
  subject text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);
create index auth_link_expiry on auth_links(expires_at);
create function purge_link_receipts() returns trigger language plpgsql as $$
begin
  delete from auth_links where subject=old.id;
  return old;
end $$;
create trigger auth_link_cleanup after delete on "user" for each row execute function purge_link_receipts();
