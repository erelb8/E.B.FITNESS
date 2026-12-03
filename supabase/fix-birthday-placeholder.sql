-- Birthday greetings: skip January 1st.
--
-- Why: a trainee whose age (not birth date) was typed in gets YYYY-01-01 as the
-- birth date, and so does a date typed without knowing the day. In December 2026
-- that was 11 of 31 active trainees. Without this, all of them get the birthday
-- card and the birthday notification on January 1st.
--
-- What changes: the body of is_birthday(text) only. Its two callers
-- (trainee_coach and push_due) are not touched.
-- Known limit: a trainee really born on January 1st gets no card or notification
-- from the server. The coach still sees the row in the app once the date is
-- marked as the real one (birthExact), and can send the greeting by WhatsApp.
--
-- Safe to run twice. Reads nothing from the trainees table.

create or replace function public.is_birthday(p_birth text)
returns boolean
language sql stable set search_path = public as $$
  select case
    when coalesce(p_birth, '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then false
    when substr(p_birth, 6, 5) = '01-01' then false
    when substr(p_birth, 6, 5) = to_char(now() at time zone 'Asia/Jerusalem', 'MM-DD') then true
    when substr(p_birth, 6, 5) = '02-29'
         and to_char(now() at time zone 'Asia/Jerusalem', 'MM-DD') = '02-28'
         and extract(day from (date_trunc('year', now() at time zone 'Asia/Jerusalem')
                               + interval '2 months' - interval '1 day')) = 28 then true
    else false
  end;
$$;

revoke all on function public.is_birthday(text) from public, anon, authenticated;

-- Check: both must be false.
select public.is_birthday('1990-01-01') as jan_first, public.is_birthday('not a date') as bad_input;
