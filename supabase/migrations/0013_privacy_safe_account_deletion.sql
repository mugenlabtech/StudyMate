-- Preserve institutional/financial audit records while removing direct user identifiers.
alter table public.admin_audit_logs alter column actor_id drop not null;
alter table public.admin_payments alter column user_id drop not null;
alter table public.academic_papers alter column uploaded_by drop not null;
