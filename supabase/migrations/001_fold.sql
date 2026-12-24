begin;
create function public.touch_row() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;

create table public.profiles(
id uuid primary key default gen_random_uuid(),
user_id uuid not null unique references auth.users(id) on delete cascade,
created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
name text not null check(length(name)<=80)
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public,anon,authenticated;
grant select,insert,update,delete on public.profiles to authenticated;
create policy own_rows on public.profiles for all to authenticated
using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger updated before update on public.profiles for each row execute function public.touch_row();

create table public.user_preferences(
id uuid primary key default gen_random_uuid(),
user_id uuid not null unique references auth.users(id) on delete cascade,
created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
settings jsonb not null check(jsonb_typeof(settings)='object' and pg_column_size(settings)<4096)
);
alter table public.user_preferences enable row level security;
revoke all on public.user_preferences from public,anon,authenticated;
grant select,insert,update,delete on public.user_preferences to authenticated;
create policy own_rows on public.user_preferences for all to authenticated
using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger updated before update on public.user_preferences for each row execute function public.touch_row();

create table public.projects(
id uuid primary key default gen_random_uuid(),
user_id uuid not null  references auth.users(id) on delete cascade,
created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
name text not null check(length(trim(name)) between 1 and 100),
description text not null check(length(description)<=5000),
icon text not null check(length(icon)<=30),
position double precision not null, archived boolean not null, unique(id,user_id)
);
alter table public.projects enable row level security;
revoke all on public.projects from public,anon,authenticated;
grant select,insert,update,delete on public.projects to authenticated;
create policy own_rows on public.projects for all to authenticated
using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger updated before update on public.projects for each row execute function public.touch_row();

create table public.tasks(
id uuid primary key default gen_random_uuid(),
user_id uuid not null  references auth.users(id) on delete cascade,
created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
title text not null check(length(trim(title)) between 1 and 250),
description text not null check(length(description)<=10000),
project_id uuid, foreign key(project_id,user_id) references public.projects(id,user_id) on delete set null (project_id),
priority smallint not null check(priority between 0 and 4),
status smallint not null check(status between 0 and 2),
completed_at timestamptz, check((status=2)=(completed_at is not null)),
start_date date, due date, check(start_date<=due),
minutes integer not null check(minutes between 0 and 100000),
position double precision not null, archived boolean not null, deleted boolean not null,
repeat text not null check(repeat in ('Never','Daily','Weekly','Monthly','Weekdays','Custom')),
interval_days int not null check(interval_days between 1 and 3650),
weekdays int[] not null check(weekdays <@ array[0,1,2,3,4,5,6] and (repeat<>'Weekdays' or cardinality(weekdays)>0)),
previous_id uuid, unique(user_id,previous_id), check(previous_id<>id),
foreign key(previous_id,user_id) references public.tasks(id,user_id) on delete set null (previous_id), unique(id,user_id)
);
alter table public.tasks enable row level security;
revoke all on public.tasks from public,anon,authenticated;
grant select,insert,update,delete on public.tasks to authenticated;
create policy own_rows on public.tasks for all to authenticated
using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger updated before update on public.tasks for each row execute function public.touch_row();

create table public.labels(
id uuid primary key default gen_random_uuid(),
user_id uuid not null  references auth.users(id) on delete cascade,
created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
name text not null check(length(trim(name)) between 1 and 50), unique(user_id,name), unique(id,user_id)
);
alter table public.labels enable row level security;
revoke all on public.labels from public,anon,authenticated;
grant select,insert,update,delete on public.labels to authenticated;
create policy own_rows on public.labels for all to authenticated
using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger updated before update on public.labels for each row execute function public.touch_row();

create table public.subtasks(
id uuid primary key default gen_random_uuid(),
user_id uuid not null  references auth.users(id) on delete cascade,
created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
task_id uuid not null, foreign key(task_id,user_id) references public.tasks(id,user_id) on delete cascade,
title text not null check(length(trim(title)) between 1 and 250), done boolean not null, position integer not null
);
alter table public.subtasks enable row level security;
revoke all on public.subtasks from public,anon,authenticated;
grant select,insert,update,delete on public.subtasks to authenticated;
create policy own_rows on public.subtasks for all to authenticated
using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger updated before update on public.subtasks for each row execute function public.touch_row();

create table public.task_labels(
id uuid primary key default gen_random_uuid(),
user_id uuid not null  references auth.users(id) on delete cascade,
created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
task_id uuid not null,label_id uuid not null,unique(task_id,label_id),
foreign key(task_id,user_id) references public.tasks(id,user_id) on delete cascade,
foreign key(label_id,user_id) references public.labels(id,user_id) on delete cascade
);
alter table public.task_labels enable row level security;
revoke all on public.task_labels from public,anon,authenticated;
grant select,insert,update,delete on public.task_labels to authenticated;
create policy own_rows on public.task_labels for all to authenticated
using (user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger updated before update on public.task_labels for each row execute function public.touch_row();
create index on public.tasks(user_id,due);
create index on public.tasks(user_id,status,completed_at);
create index on public.tasks(user_id,project_id);
create index on public.projects(user_id,position);
create index on public.subtasks(user_id,task_id);
create index on public.task_labels(user_id,label_id);

-- Apply a whole edit including child collections in the caller's transaction.
create function public.save_changes(owner uuid,changes jsonb) returns void
language plpgsql security invoker set search_path='' as $$
declare item jsonb; tag text; tid uuid; lid uuid;
begin
if owner is null or owner is distinct from auth.uid() then raise exception 'Invalid owner'; end if;
if changes ? 'name' then
insert into public.profiles(user_id,name) values(owner,changes->>'name') on conflict(user_id) do update set name=excluded.name;
end if;
if changes ? 'prefs' then
insert into public.user_preferences(user_id,settings) values(owner,changes->'prefs') on conflict(user_id) do update set settings=excluded.settings;
end if;
delete from public.projects where id=(changes->>'remove')::uuid and user_id=owner;
delete from public.tasks where user_id=owner and id in (select value::uuid from jsonb_array_elements_text(changes->'purge'));
for item in select value from jsonb_array_elements(changes->'projects') loop
insert into public.projects(user_id,id,name,description,icon,position,archived) select owner,id,name,description,icon,position,archived from jsonb_populate_record(null::public.projects,item)
on conflict(id) do update set name=excluded.name,
    description=excluded.description,
    icon=excluded.icon,
    position=excluded.position,
    archived=excluded.archived;
end loop;
for item in select value from jsonb_array_elements(changes->'tasks') loop
tid:=(item->>'id')::uuid;
insert into public.tasks(user_id,id,title,description,project_id,due,start_date,minutes,priority,status,completed_at,position,archived,deleted,repeat,interval_days,weekdays,previous_id) select owner,id,title,description,project_id,due,start_date,minutes,priority,status,completed_at,position,archived,deleted,repeat,interval_days,weekdays,previous_id from jsonb_populate_record(null::public.tasks,item)
on conflict(id) do update set title=excluded.title,
    description=excluded.description,
    project_id=excluded.project_id,
    due=excluded.due,
    start_date=excluded.start_date,
    minutes=excluded.minutes,
    priority=excluded.priority,
    status=excluded.status,
    completed_at=excluded.completed_at,
    position=excluded.position,
    archived=excluded.archived,
    deleted=excluded.deleted,
    repeat=excluded.repeat,
    interval_days=excluded.interval_days,
    weekdays=excluded.weekdays,
    previous_id=excluded.previous_id;
delete from public.subtasks where task_id=tid and user_id=owner;
insert into public.subtasks(user_id,task_id,title,done,position)
select owner,tid,s->>'title',(s->>'done')::boolean,i from jsonb_array_elements(item->'subtasks') with ordinality as a(s,i);
delete from public.task_labels where task_id=tid and user_id=owner;
for tag in select distinct value from jsonb_array_elements_text(item->'labels') loop
insert into public.labels(user_id,name) values(owner,tag) on conflict(user_id,name) do update set name=excluded.name returning id into lid;
insert into public.task_labels(user_id,task_id,label_id) values(owner,tid,lid);
end loop;
end loop;
end $$;
revoke execute on function public.save_changes(uuid,jsonb) from public,anon;
grant execute on function public.save_changes(uuid,jsonb) to authenticated;
commit;
