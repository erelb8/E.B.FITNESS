-- Trainee program edits: keep the coach's day fields, and let the coach's app
-- see that the row moved.
--
-- Found 6.12.2026. trainee_update_program rebuilt every day from name and
-- exercises only, so a trainee who used "edit my program" erased the day's
-- place (set on 106 days) and the coach's day note (9 days). It also left
-- private.rev alone, so a coach device holding an older copy could push the
-- whole row back over the trainee's edit without the stale-write check
-- noticing.
--
-- What changes:
--   trainee_update_program  keeps day place and note,
--                           stamps program.traineeEditAt, bumps private.rev
--   trainee_update_note     bumps private.rev
-- Same limits as before (14 days, 40 exercises a day, field lengths).
-- Signatures, owners and grants are unchanged. Safe to run twice.

create or replace function public.trainee_update_program(p_token text, p_program jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id    text;
  v_days  jsonb;
  v_clean jsonb := '[]'::jsonb;
  v_ex    jsonb;
  v_day   jsonb;
  v_row   jsonb;
  d       jsonb;
  e       jsonb;
begin
  select id into v_id from public.trainees
   where access_token = p_token and access_active
     and not deleted and status <> 'archived';
  if v_id is null then
    raise exception 'invalid token';
  end if;

  v_days := coalesce(p_program->'days', '[]'::jsonb);
  if jsonb_typeof(v_days) <> 'array' or jsonb_array_length(v_days) > 14 then
    raise exception 'invalid program';
  end if;

  for d in select value from jsonb_array_elements(v_days) loop
    v_ex := '[]'::jsonb;
    if jsonb_typeof(d->'exercises') = 'array' then
      for e in select value from jsonb_array_elements(d->'exercises') loop
        if jsonb_array_length(v_ex) >= 40 then exit; end if;
        v_row := jsonb_build_object(
          'name',   left(coalesce(e->>'name',   ''), 120),
          'sets',   left(coalesce(e->>'sets',   ''), 10),
          'reps',   left(coalesce(e->>'reps',   ''), 10),
          'rest',   left(coalesce(e->>'rest',   ''), 10),
          'weight', left(coalesce(e->>'weight', ''), 20),
          'note',   left(coalesce(e->>'note',   ''), 300)
        );
        v_ex := v_ex || jsonb_build_array(v_row);
      end loop;
    end if;
    v_day := jsonb_build_object(
      'name',      left(coalesce(d->>'name', ''), 80),
      'exercises', v_ex
    );
    if coalesce(d->>'place', '') <> '' then
      v_day := v_day || jsonb_build_object('place', left(d->>'place', 20));
    end if;
    if coalesce(d->>'note', '') <> '' then
      v_day := v_day || jsonb_build_object('note', left(d->>'note', 1000));
    end if;
    v_clean := v_clean || jsonb_build_array(v_day);
  end loop;

  -- only the days are replaced; targets and the coach's other fields stay
  update public.trainees
     set program = jsonb_set(
           coalesce(program, '{}'::jsonb)
             || jsonb_build_object('traineeEditAt',
                  to_char(now() at time zone 'Asia/Jerusalem', 'YYYY-MM-DD"T"HH24:MI')),
           '{days}', v_clean),
         private = coalesce(private, '{}'::jsonb) || jsonb_build_object('rev',
           case when coalesce(private->>'rev', '') ~ '^[0-9]+$'
                then (private->>'rev')::int + 1 else 1 end)
   where id = v_id
   returning program into p_program;

  return p_program;
end;
$$;

create or replace function public.trainee_update_note(p_token text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_id text; v_note text; v_prog jsonb;
begin
  select id into v_id from public.trainees
   where access_token = p_token and access_active and not deleted and status <> 'archived';
  if v_id is null then raise exception 'invalid token'; end if;
  v_note := left(btrim(coalesce(p_note, '')), 2000);
  update public.trainees
     set program = jsonb_set(coalesce(program, '{}'::jsonb), '{traineeNote}', to_jsonb(v_note), true),
         private = case
           when coalesce(program->>'traineeNote', '') = v_note then private
           else coalesce(private, '{}'::jsonb) || jsonb_build_object('rev',
             case when coalesce(private->>'rev', '') ~ '^[0-9]+$'
                  then (private->>'rev')::int + 1 else 1 end)
         end
   where id = v_id returning program into v_prog;
  return v_prog;
end;
$$;

revoke all on function public.trainee_update_program(text, jsonb) from public;
revoke all on function public.trainee_update_note(text, text) from public;
grant execute on function public.trainee_update_program(text, jsonb) to anon, authenticated;
grant execute on function public.trainee_update_note(text, text) to anon, authenticated;

-- Check: both functions now mention rev; the first also keeps place
select p.proname,
       position('''rev''' in pg_get_functiondef(p.oid)) > 0 as bumps_rev,
       position('''place''' in pg_get_functiondef(p.oid)) > 0 as keeps_place
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('trainee_update_program', 'trainee_update_note');
