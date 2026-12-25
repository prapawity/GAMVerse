-- The owner changes only when somebody hands the office over (offices/ownership.ts sets this for its own
-- transaction). The old rule replaced owners who had not signed in for 30 days.
CREATE OR REPLACE FUNCTION app_prevent_office_owner_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.owner_username IS DISTINCT FROM OLD.owner_username
    AND current_setting('gamverse.office_handover', true) IS DISTINCT FROM OLD.id::text THEN
    RAISE EXCEPTION 'An office owner can only be changed by handing the office over';
  END IF;
  RETURN NEW;
END;
$$;
