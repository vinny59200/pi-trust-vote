-- Remplacer les deux valeurs dans une copie privée uniquement.
do $setup$
declare
 voter_code text := 'REMPLACER_VOTE';
 admin_code text := 'REMPLACER_ADMIN';
begin
 if voter_code='REMPLACER_VOTE' or admin_code='REMPLACER_ADMIN' or voter_code=admin_code
    or octet_length(voter_code) not between 1 and 72 or octet_length(admin_code) not between 1 and 72
 then raise exception 'Choisir deux codes différents (1 à 72 octets)'; end if;
 insert into pi_trust.secrets(singleton,voter,admin)
 values(true,extensions.crypt(voter_code,extensions.gen_salt('bf',10)),extensions.crypt(admin_code,extensions.gen_salt('bf',10)))
 on conflict(singleton) do update set voter=excluded.voter,admin=excluded.admin;
 delete from pi_trust.sessions where fingerprint is not null;
end $setup$;
