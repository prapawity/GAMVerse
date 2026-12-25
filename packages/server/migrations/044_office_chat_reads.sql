-- How far each person has read each conversation. thread is 'office' or 'dm:<other person>'.
CREATE TABLE app_office_chat_reads (
  office_id uuid NOT NULL REFERENCES app_offices(id) ON DELETE CASCADE,
  username varchar(24) NOT NULL REFERENCES app_users(username) ON DELETE CASCADE,
  thread text NOT NULL,
  last_read_id bigint NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (office_id, username, thread)
);

-- Nobody should find months of old messages marked as new, so everything written before this change counts as read.
INSERT INTO app_office_chat_reads(office_id, username, thread, last_read_id)
SELECT people.office_id, people.username, 'office', latest.id
FROM (SELECT office_id, username FROM app_office_memberships
      UNION SELECT offices.id, users.username FROM app_offices offices JOIN app_users users ON users.username = offices.owner_username) people
JOIN (SELECT office_id, max(id) AS id FROM app_office_chat_messages WHERE scope = 'office' GROUP BY office_id) latest USING (office_id);

INSERT INTO app_office_chat_reads(office_id, username, thread, last_read_id)
SELECT messages.office_id, users.username, 'dm:' || messages.sender_username, max(messages.id)
FROM app_office_chat_messages messages JOIN app_users users ON users.username = messages.recipient_username
WHERE messages.scope = 'dm' GROUP BY messages.office_id, users.username, messages.sender_username;
