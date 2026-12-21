-- Fish & Penguin Island. Run after supabase.sql.
create table fitlog_private.island (
  id boolean primary key default true check(id),
  spent integer not null default 0 check(spent>=0),
  shrimp integer not null default 0 check(shrimp>=0),
  hunger integer not null default 20 check(hunger between 0 and 20),
  tick timestamptz not null default now(),
  nets timestamptz[] not null default '{}' check(cardinality(nets)<=3),
  revision integer not null default 0
);
alter table fitlog_private.island enable row level security;
revoke all on fitlog_private.island from public,anon,authenticated;

-- Authorize with the same revocable capability as the calendar. Never accept a client balance or clock.
create function fitlog_private.play_island(token text, action text, expected integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  cal jsonb;
  s fitlog_private.island%rowtype;
  t timestamptz;
  due integer;
  earned integer;
  caught integer:=0;
  result text:='ok';
  changed boolean:=false;
begin
  if auth.uid() is not null or action is null or action not in ('read','feed','shrimp','net') then
    raise exception 'denied';
  end if;
  cal:=public.fitlog_access(token)->'calendar';
  if cal is null or cal='null'::jsonb then raise exception 'denied'; end if;
  select 10*count(distinct l->>'date') into earned
    from jsonb_array_elements(cal->'logs') l
    join jsonb_array_elements(cal->'plans') p on p->>'date'=l->>'date';

  insert into fitlog_private.island(id) values(true) on conflict do nothing;
  select * into strict s from fitlog_private.island where id for update;
  t:=clock_timestamp();
  due:=floor(extract(epoch from (t-s.tick))/21600);
  if due>0 then
    s.tick:=s.tick+due*interval '6 hours';
    s.hunger:=greatest(0,s.hunger-due);
    changed:=true;
  end if;
  for i in 1..cardinality(s.nets) loop
    due:=floor(extract(epoch from (t-s.nets[i]))/3600);
    if due>0 then
      s.nets[i]:=s.nets[i]+due*interval '1 hour';
      for h in 1..due loop
        if random()<0.30 then caught:=caught+1; end if;
      end loop;
      changed:=true;
    end if;
  end loop;
  s.shrimp:=s.shrimp+caught;
  if action<>'read' then
    if expected is distinct from s.revision then result:='conflict';
    elsif action='feed' then
      if s.hunger=20 then result:='full';
      elsif s.shrimp=0 then result:='empty';
      else s.shrimp:=s.shrimp-1; s.hunger:=s.hunger+1;
      end if;
    elsif action='shrimp' then
      if earned-s.spent<5 then result:='poor';
      else s.spent:=s.spent+5; s.shrimp:=s.shrimp+10;
      end if;
    elsif action='net' then
      if cardinality(s.nets)>=3 then result:='limit';
      elsif earned-s.spent<25 then result:='poor';
      else s.spent:=s.spent+25; s.nets:=array_append(s.nets,t);
      end if;
    end if;
    if result='ok' then s.revision:=s.revision+1; changed:=true; end if;
  end if;
  if changed then
    update fitlog_private.island set spent=s.spent,shrimp=s.shrimp,hunger=s.hunger,
      tick=s.tick,nets=s.nets,revision=s.revision where id;
  end if;
  return jsonb_build_object('coins',greatest(0,earned-s.spent),'earned',earned,
    'debt',greatest(0,s.spent-earned),'shrimp',s.shrimp,'hunger',s.hunger,
    'nets',cardinality(s.nets),'caught',caught,'revision',s.revision,'result',result);
end;
$$;
revoke all on function fitlog_private.play_island(text,text,integer) from public,anon,authenticated;
grant execute on function fitlog_private.play_island(text,text,integer) to anon;

create function public.fitlog_island(token text, action text, expected integer)
returns jsonb language sql security invoker set search_path=''
begin atomic
  select fitlog_private.play_island(token,action,expected);
end;
revoke all on function public.fitlog_island(text,text,integer) from public,anon,authenticated;
grant execute on function public.fitlog_island(text,text,integer) to anon;
