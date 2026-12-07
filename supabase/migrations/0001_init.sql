-- Loozit — סכמת מסד הנתונים ל-Supabase
-- מריצים פעם אחת: Supabase Dashboard → SQL Editor → מדביקים את כל הקובץ → Run
--
-- עקרונות:
-- * כל טבלה שומרת created_by_id (המשתמש שיצר) ו-created_date / updated_date,
--   באותם שמות שהקוד של Base44 השתמש בהם, כדי שהאפליקציה תעבוד בלי שינויים גדולים.
-- * Row Level Security פעיל על הכל: כל משתמש רואה רק את הנתונים שלו.
--   (ב-Base44 הטבלאות היו פתוחות לכל המשתמשים — כולל קטגוריות והגדרות של אחרים.)

create extension if not exists pgcrypto;

-- ---------- עדכון אוטומטי של updated_date ----------
create or replace function public.touch_updated_date()
returns trigger language plpgsql as $$
begin
  new.updated_date = now();
  return new;
end $$;

-- ---------- קטגוריות ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  name text not null,
  emoji text,
  color text,
  default_minutes double precision,
  profile_type text check (profile_type in ('student', 'worker', 'all')),
  schedule_type text check (schedule_type in ('specific_datetime', 'deadline'))
);

-- ---------- משימות ----------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  title text not null,
  notes text,
  category_id text,
  urgency text check (urgency in ('low', 'medium', 'high')),
  deadline text,
  scheduled_date text,
  scheduled_start_time text,
  estimated_minutes double precision,
  actual_minutes double precision,
  status text not null default 'pending' check (status in ('pending', 'done')),
  completed_date text,
  recurring boolean not null default false,
  reminder text,
  invited_user_ids jsonb not null default '[]'::jsonb,
  invite_status jsonb,
  owner_id text
);
create index tasks_owner_idx on public.tasks (created_by_id, created_date desc);
create index tasks_date_idx on public.tasks (created_by_id, scheduled_date);

-- ---------- תזכורות (Todo) ----------
create table public.todos (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  title text not null,
  done boolean not null default false
);

-- ---------- הגדרות משתמש ----------
create table public.user_settings (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  profile_type text check (profile_type in ('student', 'worker')),
  gender text check (gender in ('female', 'male')),
  email text,
  display_name text,
  day_hours jsonb,
  timetable jsonb not null default '[]'::jsonb,
  constraints jsonb not null default '[]'::jsonb,
  blocked_days jsonb not null default '[]'::jsonb,
  break_minutes double precision,
  fixed_breaks jsonb not null default '[]'::jsonb
);
create index user_settings_email_idx on public.user_settings (lower(email));

-- ---------- זימונים קבוצתיים ----------
create table public.task_invites (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  task_id text,
  task_title text not null,
  task_deadline text,
  task_estimated_minutes double precision,
  task_category_id text,
  task_notes text,
  inviter_id uuid not null references auth.users(id) on delete cascade,
  inviter_name text,
  invitee_id uuid not null references auth.users(id) on delete cascade,
  invitee_email text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  decline_reason text,
  alternative_date text,
  alternative_start_time text,
  alternative_end_time text,
  proposed_date text,
  proposed_start_time text,
  proposed_end_time text,
  deleted_by jsonb not null default '[]'::jsonb
);
create index task_invites_invitee_idx on public.task_invites (invitee_id, created_date desc);
create index task_invites_inviter_idx on public.task_invites (inviter_id, created_date desc);

create table public.invite_messages (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  invite_id uuid not null references public.task_invites(id) on delete cascade,
  sender_id uuid not null,
  sender_name text,
  content text not null,
  message_type text not null default 'text' check (message_type in ('text', 'decline', 'alternative', 'accept'))
);
create index invite_messages_invite_idx on public.invite_messages (invite_id, created_date);

-- ---------- פידבק ----------
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  user_id text,
  user_email text,
  type text not null check (type in ('bug', 'feature', 'question')),
  description text not null,
  status text not null default 'new' check (status in ('new', 'in_review', 'resolved'))
);

-- ---------- מונה שימוש ב-AI (למגבלה יומית) ----------
create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  count integer not null default 0,
  primary key (user_id, day)
);

-- טריגרים של updated_date
do $$
declare t text;
begin
  foreach t in array array['categories','tasks','todos','user_settings','task_invites','invite_messages','feedback'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_date()', t, t);
  end loop;
end $$;

-- ================= Row Level Security =================
alter table public.categories      enable row level security;
alter table public.tasks           enable row level security;
alter table public.todos           enable row level security;
alter table public.user_settings   enable row level security;
alter table public.task_invites    enable row level security;
alter table public.invite_messages enable row level security;
alter table public.feedback        enable row level security;
alter table public.ai_usage        enable row level security;  -- אין מדיניות: נגיש רק לשרת

-- טבלאות "שלי בלבד"
do $$
declare t text;
begin
  foreach t in array array['categories','tasks','todos','user_settings'] loop
    execute format('create policy "own rows" on public.%I for all to authenticated
                    using (created_by_id = auth.uid()) with check (created_by_id = auth.uid())', t);
  end loop;
end $$;

-- פידבק: אפשר רק לשלוח. קוראים אותו מלוח הבקרה של Supabase.
create policy "send feedback" on public.feedback for insert to authenticated
  with check (created_by_id = auth.uid());

-- זימונים: רק המזמין והמוזמן
create policy "participants read" on public.task_invites for select to authenticated
  using (auth.uid() in (inviter_id, invitee_id));
create policy "inviter creates" on public.task_invites for insert to authenticated
  with check (inviter_id = auth.uid() and created_by_id = auth.uid());
create policy "participants update" on public.task_invites for update to authenticated
  using (auth.uid() in (inviter_id, invitee_id))
  with check (auth.uid() in (inviter_id, invitee_id));
create policy "inviter deletes" on public.task_invites for delete to authenticated
  using (inviter_id = auth.uid());

-- הודעות בצ'אט זימון: רק משתתפי הזימון
create policy "participants read messages" on public.invite_messages for select to authenticated
  using (exists (select 1 from public.task_invites i
                 where i.id = invite_id and auth.uid() in (i.inviter_id, i.invitee_id)));
create policy "participants send messages" on public.invite_messages for insert to authenticated
  with check (sender_id = auth.uid() and created_by_id = auth.uid()
              and exists (select 1 from public.task_invites i
                          where i.id = invite_id and auth.uid() in (i.inviter_id, i.invitee_id)));

-- ================= פונקציות לחיפוש משתמשים בלי לחשוף את ההגדרות שלהם =================

-- חיפוש משתמש לפי אימייל: מחזיר רק מזהה, אימייל ושם תצוגה
create or replace function public.find_user_by_email(p_email text)
returns table (id uuid, email text, display_name text)
language sql stable security definer set search_path = public as $$
  select s.created_by_id, s.email, s.display_name
  from public.user_settings s
  where auth.uid() is not null and lower(s.email) = lower(trim(p_email))
  limit 1;
$$;

-- זמינות של משתמש אחר בתאריך מסוים, בלי לחשוף את הלוז שלו:
-- 'unavailable_hard' = אילוץ קבוע ביום הזה
-- 'unavailable_soft' = יום לא פעיל / יום חסום
-- 'available'
create or replace function public.get_user_availability(p_user_id uuid, p_date text)
returns text
language plpgsql stable security definer set search_path = public as $$
declare
  s public.user_settings;
  dow int;
  dh jsonb;
begin
  if auth.uid() is null then return 'available'; end if;
  select * into s from public.user_settings where created_by_id = p_user_id;
  if not found or p_date is null or p_date = '' then return 'available'; end if;
  dow := extract(dow from p_date::date);

  if exists (select 1 from jsonb_array_elements(coalesce(s.constraints, '[]'::jsonb)) c
             where (c->>'day') ~ '^\d+$' and (c->>'day')::int = dow) then
    return 'unavailable_hard';
  end if;

  dh := case jsonb_typeof(s.day_hours)
          when 'object' then s.day_hours -> (dow::text)
          when 'array'  then s.day_hours -> dow
        end;
  if dh is not null and (dh->>'active') = 'false' then
    return 'unavailable_soft';
  end if;

  if exists (select 1 from jsonb_array_elements(coalesce(s.blocked_days, '[]'::jsonb)) b
             where b->>'date' = p_date) then
    return 'unavailable_soft';
  end if;

  return 'available';
end $$;

revoke all on function public.find_user_by_email(text) from public, anon;
revoke all on function public.get_user_availability(uuid, text) from public, anon;
grant execute on function public.find_user_by_email(text) to authenticated;
grant execute on function public.get_user_availability(uuid, text) to authenticated;

-- ================= עדכונים בזמן אמת (צ'אט זימונים) =================
alter publication supabase_realtime add table public.task_invites, public.invite_messages;

-- ================= קבצים מצורפים =================
insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 20971520)  -- עד 20MB לקובץ
on conflict (id) do nothing;

create policy "upload own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own files" on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
