-- Atomically records a successful model answer on a ticket that is still unclassified.
-- The owner and the category_changed event keep coming from the tickets triggers.

create function public.record_classification(
  p_ticket_id uuid,
  p_state public.classification_state,
  p_model_category text,
  p_confidence numeric,
  p_reason text
) returns public.classification_state
language plpgsql
set search_path = ''
as $$
declare
  v_state public.classification_state;
begin
  if p_state not in ('classified', 'low_confidence') then
    raise exception 'record_classification only records classified or low_confidence results'
      using errcode = '22023';
  end if;

  -- A low-confidence result is never assigned, and a category already set by the admin always wins.
  update public.tickets
     set model_category_slug = p_model_category,
         model_confidence = p_confidence,
         model_reason = p_reason,
         classification_state = p_state,
         classification_error = null,
         classified_at = now(),
         category_slug = coalesce(category_slug, case when p_state = 'classified' then p_model_category end)
   where id = p_ticket_id
     and classification_state = 'unclassified'
  returning classification_state into v_state;

  return v_state; -- null: the ticket does not exist or was no longer unclassified
end;
$$;

revoke execute on function public.record_classification(uuid, public.classification_state, text, numeric, text)
  from public, anon, authenticated;
grant execute on function public.record_classification(uuid, public.classification_state, text, numeric, text)
  to service_role;
