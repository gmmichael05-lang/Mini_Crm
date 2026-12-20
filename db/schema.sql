-- HarborLead — Mini CRM for Business Leads
-- Run this in the Supabase SQL Editor before starting the Spring Boot backend.

create extension if not exists pgcrypto;

create table if not exists leads (
  id              uuid primary key default gen_random_uuid(),
  osm_id          text unique,                      -- e.g. 'node/123456789'
  name            text not null,
  category        text not null check (category in ('Restaurant','Cafe','Hotel')),
  city            text not null,
  address         text not null,
  phone           text,
  email           text,
  website         text,
  source_url      text not null,
  latitude        double precision,
  longitude       double precision,
  status          text not null default 'New'
                  check (status in ('New','Contacted','Interested','Not Interested')),
  reviewed        boolean not null default false,
  follow_up_date  date,
  notes           text,
  note_history    text,                             -- JSON array of { text, createdAt }
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_leads_city           on leads (city);
create index if not exists idx_leads_category       on leads (category);
create index if not exists idx_leads_status         on leads (status);
create index if not exists idx_leads_reviewed       on leads (reviewed);
create index if not exists idx_leads_follow_up_date on leads (follow_up_date);
create index if not exists idx_leads_name           on leads (lower(name));

-- Optional integrity check query to run after importing data/leads.csv:
-- select count(*) as total,
--        count(distinct osm_id) as unique_ids,
--        count(*) filter (where category = 'Restaurant') as restaurants,
--        count(*) filter (where category = 'Cafe') as cafes,
--        count(*) filter (where category = 'Hotel') as hotels,
--        count(*) filter (where reviewed = false) as pending_review
-- from leads;
