-- DRAFT for Cloudflare D1 (SQLite). Not applied anywhere yet. Same names as src/club/types.ts.
-- Only the site's own server code reaches this database. /admin/ and its API sit behind
-- Cloudflare Access, which lets in the director's email address only.

create table opportunities (
  id           text primary key,
  slug         text not null unique,
  title        text not null,
  category     text not null check (category in ('practice', 'meet', 'event', 'club')),
  summary      text not null default '',
  description  text not null default '',
  location     text not null default '',
  requirements text not null default '[]',  -- JSON list
  status       text not null default 'draft' check (status in ('draft', 'published', 'closed'))
);

create table shifts (
  id             text primary key,
  opportunity_id text not null references opportunities (id),
  label          text not null,
  date           text,  -- YYYY-MM-DD; null for flexible work
  start_time     text,
  end_time       text,
  needed         integer not null check (needed > 0),
  credit_hours   real not null default 0
);

-- Personal information: never returned by a public page or API.
create table signups (
  id          text primary key,
  shift_id    text not null references shifts (id),
  first_name  text not null,
  last_name   text not null,
  email       text not null collate nocase,
  phone       text not null,
  skater_name text not null default '',
  membership  text not null check (membership in ('yes', 'no', 'unsure')),
  notes       text not null default '',
  status      text not null check (status in ('confirmed', 'waitlist', 'cancelled')),
  attended    integer not null default 0,
  cancel_hash text not null unique,  -- hash of the secret in the emailed cancel link
  email_due   text,                  -- which email still has to go out; null once sent
  created_at  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One active sign-up per email address and shift.
create unique index one_active_signup on signups (shift_id, email) where status <> 'cancelled';

-- Skater Intake Form: the waitlist for a trial. Personal information, often a child's:
-- never returned by a public page or API.
create table intakes (
  id           text primary key,
  first_name   text not null,
  last_name    text not null,
  birth_date   text not null,  -- YYYY-MM-DD
  shoe_size    text not null default '',
  skating      text not null check (skating in ('none', 'basic', 'confident', 'speed')),
  contact_name text not null,
  email        text not null collate nocase,
  phone        text not null,
  notes        text not null default '',
  status       text not null default 'waiting' check (status in ('waiting', 'invited', 'joined', 'closed')),
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One active form per skater and email address.
create unique index one_active_intake on intakes (lower(first_name), lower(last_name), birth_date, email)
  where status in ('waiting', 'invited');

create table newsletters (
  id      text primary key,
  slug    text not null unique,
  title   text not null,
  date    text not null,
  excerpt text not null default '',
  blocks  text not null,  -- JSON, see NewsletterBlock
  status  text not null default 'draft' check (status in ('draft', 'published'))
);

create table schedule (
  id   integer primary key check (id = 1),  -- there is only one
  json text not null
);

-- Waitlist: open spots go to whoever waited longest, but not on the day of the shift
-- (the director phones then). '-7 hours' is BC time.
create trigger promote_after_cancel after update of status on signups
when old.status = 'confirmed' and new.status = 'cancelled'
begin
  update signups set status = 'confirmed', email_due = 'promoted'
  where id in (
    select g.id from signups g join shifts s on s.id = g.shift_id
    where g.shift_id = new.shift_id and g.status = 'waitlist'
      and (s.date is null or s.date > date('now', '-7 hours'))
    order by g.created_at, g.id
    limit (select max(0, s.needed - (select count(*) from signups c where c.shift_id = s.id and c.status = 'confirmed'))
           from shifts s where s.id = new.shift_id));
end;

create trigger promote_after_more_needed after update of needed on shifts
when new.needed > old.needed
begin
  update signups set status = 'confirmed', email_due = 'promoted'
  where id in (
    select g.id from signups g
    where g.shift_id = new.id and g.status = 'waitlist'
      and (new.date is null or new.date > date('now', '-7 hours'))
    order by g.created_at, g.id
    limit max(0, new.needed - (select count(*) from signups c where c.shift_id = new.id and c.status = 'confirmed')));
end;

-- Signing up is ONE statement, so two people cannot both take the last spot:
--
--   insert into signups (id, shift_id, first_name, last_name, email, phone, skater_name,
--                        membership, notes, cancel_hash, status, email_due)
--   select ?1, s.id, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, x.status, x.status
--   from (select s.id, case when (select count(*) from signups c where c.shift_id = s.id and c.status = 'confirmed') < s.needed
--                           then 'confirmed' else 'waitlist' end as status
--         from shifts s join opportunities o on o.id = s.opportunity_id
--         where s.id = ?2 and o.status = 'published') x join shifts s on s.id = x.id
--   returning status;
--
-- No row back: closed or not found. Unique-index error: already signed up.
