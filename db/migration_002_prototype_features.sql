-- Run this in Supabase SQL Editor if you already created the leads table
-- with the original version of db/schema.sql.

alter table leads
  add column if not exists reviewed boolean not null default false;

alter table leads
  add column if not exists follow_up_date date;

alter table leads
  add column if not exists note_history text;

create index if not exists idx_leads_reviewed       on leads (reviewed);
create index if not exists idx_leads_follow_up_date on leads (follow_up_date);
