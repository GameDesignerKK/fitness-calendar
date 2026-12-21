-- Run once on a new Supabase project, as the database administrator.
-- Replace OWNER_DIGEST with the hex SHA-256 digest of a private 32-byte hex token.
begin;
create schema if not exists fitlog_private;
revoke all on schema fitlog_private from public, anon, authenticated;
create table fitlog_private.calendar (
  id boolean primary key default true check(id),
  owner_digest text not null check(owner_digest ~ '^[a-f0-9]{64}$'),
  viewer text check(viewer ~ '^[a-f0-9]{64}$'),
  revision integer not null default 0,
  calendar jsonb,
  updated timestamptz default now()
);
alter table fitlog_private.calendar enable row level security;
revoke all on table fitlog_private.calendar from public, anon, authenticated;
insert into fitlog_private.calendar (owner_digest) values ('OWNER_DIGEST');

create function public.fitlog_access(
  token text, operation text default 'read', expected integer default null,
  payload jsonb default null, new_viewer text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r fitlog_private.calendar%rowtype;
  editing boolean;
begin
  if token is null or token !~ '^[a-f0-9]{64}$' then
    raise exception 'denied';
  end if;
  select * into strict r from fitlog_private.calendar where id;
  editing := encode(sha256(convert_to(token,'UTF8')),'hex') = r.owner_digest;
  if not editing and (operation is distinct from 'read' or r.viewer is distinct from token) then
    raise exception 'denied';
  end if;
  if operation = 'write' then
    if payload is null or jsonb_typeof(payload) is distinct from 'object'
       or payload->>'version' is distinct from '1'
       or jsonb_typeof(payload->'plans') is distinct from 'array'
       or jsonb_typeof(payload->'logs') is distinct from 'array'
       or jsonb_typeof(payload->'moves') is distinct from 'array'
       or octet_length(payload::text)>5000000 then
       raise exception 'invalid';
    end if;
    update fitlog_private.calendar set calendar=payload, revision=revision+1, updated=now()
      where id and revision=expected returning * into r;
    if not found then raise exception 'conflict'; end if;
  elsif operation = 'share' then
    if new_viewer is not distinct from token or r.calendar is null then raise exception 'invalid'; end if;
    update fitlog_private.calendar set viewer=new_viewer, revision=revision+1, updated=now()
      where id and revision=expected returning * into r;
    if not found then raise exception 'conflict'; end if;
  elsif operation is distinct from 'read' then
    raise exception 'invalid';
  end if;
  return jsonb_build_object('calendar',r.calendar,'revision',r.revision,
    'editing',editing,'viewer',case when editing then r.viewer else null end);
end;
$$;
revoke all on function public.fitlog_access(text,text,integer,jsonb,text) from public, anon, authenticated;
grant execute on function public.fitlog_access(text,text,integer,jsonb,text) to anon;
commit;
