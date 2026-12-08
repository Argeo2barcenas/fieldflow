-- FieldFlow: atomic "save field report" function.
-- Run ONCE in Supabase > SQL Editor, after 03_merge_policies.sql.
--
-- Saving a report touches two tables (the job and its cost lines). Doing it
-- in a single database function means both writes succeed or none does.
-- The function runs with the caller's permissions (SECURITY INVOKER), so Row
-- Level Security and the technician guard trigger still apply in full.

create or replace function public.save_field_report(
  p_job_id uuid,
  p_notes text,
  p_summary text,
  p_costs jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  updated_rows integer;
begin
  -- Only jobs that are in progress or done, and that have no report yet.
  update public.jobs
     set field_notes = p_notes,
         customer_summary = p_summary
   where id = p_job_id
     and field_notes is null
     and status in ('in_progress', 'done');

  get diagnostics updated_rows = row_count;
  if updated_rows = 0 then
    raise exception 'REPORT_NOT_ALLOWED';
  end if;

  insert into public.job_costs (job_id, kind, description, quantity, unit_cost)
  select p_job_id, c.kind, c.description, c.quantity, c.unit_cost
  from jsonb_to_recordset(p_costs)
       as c(kind text, description text, quantity numeric, unit_cost numeric);
end;
$$;

revoke all on function public.save_field_report(uuid, text, text, jsonb)
  from public, anon;
grant execute on function public.save_field_report(uuid, text, text, jsonb)
  to authenticated;
