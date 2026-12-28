ALTER TABLE app_office_user_availability
  DROP CONSTRAINT IF EXISTS app_office_user_availability_status_check;

ALTER TABLE app_office_user_availability
  ADD CONSTRAINT app_office_user_availability_status_check
  CHECK (status IN ('available', 'do-not-disturb', 'in-meeting', 'away', 'back-soon', 'toilet', 'lunch', 'coffee-break'));
