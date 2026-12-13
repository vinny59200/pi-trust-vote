begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists pi_trust;
revoke all on schema pi_trust from public, anon, authenticated;
set local search_path = pi_trust, pg_catalog;
create table if not exists secrets (
 singleton boolean primary key default true check(singleton),
 voter text not null, admin text not null
);
create table if not exists members (
 id uuid primary key default gen_random_uuid(),
 display_name text not null, name_key text unique not null,
 role text not null check(role in ('DEV','TEST','PO')),
 squad text check(squad in ('Digit','Solaris'))
);
create table if not exists sessions (
 fingerprint bytea primary key,
 member_id uuid not null references members on delete cascade,
 expires timestamptz not null
);
create table if not exists votes (
 member_id uuid primary key references members on delete cascade,
 confidence_score numeric not null check(confidence_score between 0 and 5 and mod(confidence_score,0.5)=0),
 comment text not null check(length(comment)<=500),
 updated_at timestamptz not null default now()
);
revoke all on all tables in schema pi_trust from public, anon, authenticated;

create or replace function public.pi_trust_vote(request jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pi_trust as $$
declare
 op text := request->>'action';
 verb text := request->>'method';
 person members%rowtype;
 label text;
 fresh boolean;
 secret text;
 ticket text;
 fp bytea := sha256(convert_to(request->>'token','UTF8'));
 rating numeric;
begin
 if verb='POST' and op='login' then
  select voter into secret from secrets;
  if secret is null then return '{"status":503}'; end if;
  if extensions.crypt(request->>'password',secret) is distinct from secret then return '{"status":401}'; end if;
  label := regexp_replace(trim(normalize(request->>'name', NFC)), ' +',' ','g');
  if label is null or length(label) not between 1 and 60
     or label !~ '^[[:alnum:]][[:alnum:] .’''_-]*$'
     or coalesce(request->>'role','') not in ('DEV','TEST','PO') then return '{"status":400}'; end if;
  insert into members(display_name,name_key,role) values(label,lower(label),request->>'role')
   on conflict(name_key) do nothing returning * into person;
  fresh := found;
  if not fresh then select * into person from members where name_key=lower(label) for key share; end if;
  if person.id is null then return '{"status":409}'; end if;
  delete from sessions where expires<=now();
  ticket := encode(extensions.gen_random_bytes(32),'hex');
  insert into sessions values(sha256(convert_to(ticket,'UTF8')),person.id,now()+interval '8 hours');
  return jsonb_build_object('token',ticket,'created',fresh);
 end if;
 if op='logout' and verb='POST' then
  delete from sessions where fingerprint=fp;
  return '{"closed":true}';
 end if;
 select m.* into person from members m join sessions s on m.id=s.member_id
 where s.fingerprint=fp and s.expires>now();
 if not found then return '{"status":401}'; end if;
 if verb='GET' then
  return jsonb_build_object('cadence',jsonb_build_object('id',1,'title','PI 01','target',4),
   'me',person.id,'members',(select jsonb_agg(to_jsonb(m)-'name_key' order by display_name) from members m),
   'votes',coalesce((select jsonb_agg(v order by confidence_score desc,member_id) from votes v),'[]'::jsonb));
 end if;
 if verb='DELETE' and op in ('reset','remove') then
  select admin into secret from secrets;
  if secret is null or extensions.crypt(request->>'admin',secret) is distinct from secret then return '{"status":403}'; end if;
  if op='reset' then
   if request->>'confirm' is distinct from 'EFFACER' then return '{"status":400}'; end if;
   delete from members where id is not null and request->>'confirm' = 'EFFACER';
   return '{"closed":true}';
  end if;
  delete from members where id::text=request->>'member' and display_name=request->>'name';
  if not found then return '{"status":409}'; end if;
  return jsonb_build_object('closed',person.id::text=request->>'member');
 end if;
 if op is distinct from 'vote' or request->>'cadence' is distinct from '1' then return '{"status":409}'; end if;
 if verb='DELETE' then
  delete from votes where member_id=person.id;
  return '{}';
 end if;
 if verb is distinct from 'PUT' or jsonb_typeof(request->'score') is distinct from 'number'
  or jsonb_typeof(request->'comment') is distinct from 'string' or length(request->>'comment')>500 then return '{"status":400}'; end if;
 rating := (request->>'score')::numeric;
 if rating not between 0 and 5 or mod(rating,0.5)<>0 then return '{"status":400}'; end if;
 if person.role='DEV' then
  if coalesce(request->>'squad','') not in ('Digit','Solaris') then return '{"status":400}'; end if;
  update members set squad=request->>'squad' where id=person.id;
 end if;
 insert into votes(member_id,confidence_score,comment) values(person.id,rating,trim(request->>'comment'))
 on conflict(member_id) do update set confidence_score=excluded.confidence_score,comment=excluded.comment,updated_at=now();
 return '{}';
end $$;
revoke all on function public.pi_trust_vote(jsonb) from public, authenticated;
grant execute on function public.pi_trust_vote(jsonb) to anon;
notify pgrst,'reload schema';
commit;
