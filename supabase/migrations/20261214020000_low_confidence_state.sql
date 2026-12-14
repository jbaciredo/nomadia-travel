-- The model answered but was not sure enough: its proposal is stored and the ticket stays unassigned.
-- Kept in its own migration so the new value is committed before anything uses it.

alter type public.classification_state add value 'low_confidence';
