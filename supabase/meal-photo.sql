-- =====================================================================
--  E.B FIT — צילום ארוחה: בדיקת הקישור ומכסה יומית
--  להרצה ב-Supabase: SQL Editor -> New query -> הדבק הכל -> Run
--  ניתן להריץ שוב ושוב בבטחה. לא נוגע באף טבלה קיימת.
--
--  כל צילום עולה כסף, ולכן הספירה כאן ולא בדף: 12 צילומים ביום למתאמן,
--  ו-150 ביום לכל המתאמנים של מאמן יחד. נשמר רק מספר. התמונה עצמה לא
--  נשמרת בשום מקום.
-- =====================================================================

create table if not exists public.meal_photo_use (
  trainee_id text not null,
  trainer_id uuid not null,
  day        date not null,
  n          int  not null default 0,
  primary key (trainee_id, day)
);
create index if not exists meal_photo_use_day on public.meal_photo_use (trainer_id, day);

-- בלי מדיניות בכלל: אף אחד לא קורא או כותב ישירות, רק הפונקציה למטה
alter table public.meal_photo_use enable row level security;
revoke all on public.meal_photo_use from anon, authenticated;

-- p_peek: רק לבדוק כמה נשאר, בלי לספור
create or replace function public.meal_photo_take(p_token text, p_peek boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text; v_trainer uuid; v_day date := (now() at time zone 'Asia/Jerusalem')::date;
  v_n int; v_all int;
  c_one constant int := 12; c_all constant int := 150;
begin
  select t.id::text, t.trainer_id into v_id, v_trainer
    from public.trainees t
   where t.access_token = p_token and t.access_active and not t.deleted and t.status <> 'archived';
  if v_id is null then return jsonb_build_object('ok', false, 'left', 0, 'why', 'token'); end if;

  -- שני צילומים באותה שנייה נספרים אחד אחרי השני
  if not p_peek then perform pg_advisory_xact_lock(hashtext('meal_photo:' || v_trainer::text)); end if;
  select coalesce((select n from public.meal_photo_use where trainee_id = v_id and day = v_day), 0) into v_n;
  select coalesce(sum(n), 0) into v_all from public.meal_photo_use where trainer_id = v_trainer and day = v_day;
  if v_n >= c_one or v_all >= c_all then
    return jsonb_build_object('ok', false, 'left', 0, 'why', 'limit');
  end if;
  if p_peek then return jsonb_build_object('ok', true, 'left', c_one - v_n); end if;

  insert into public.meal_photo_use (trainee_id, trainer_id, day, n) values (v_id, v_trainer, v_day, 1)
  on conflict (trainee_id, day) do update set n = public.meal_photo_use.n + 1;
  delete from public.meal_photo_use where day < v_day - 60;
  return jsonb_build_object('ok', true, 'left', c_one - v_n - 1);
end $$;

revoke all on function public.meal_photo_take(text, boolean) from public;
grant execute on function public.meal_photo_take(text, boolean) to anon, authenticated;
