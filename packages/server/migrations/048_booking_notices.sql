-- Who gave a room back, and whether the person who had booked it knows. Only somebody else's hand needs a notice; it waits
-- until the person who booked has closed it, also when they are not in the office.
ALTER TABLE app_office_meeting_reservations ADD COLUMN cancelled_by varchar(24), ADD COLUMN cancel_seen_at timestamptz;
CREATE INDEX app_office_meeting_reservations_notices ON app_office_meeting_reservations(office_id, created_by)
  WHERE cancelled_by IS NOT NULL AND cancel_seen_at IS NULL;
