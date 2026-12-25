-- Short texts that a maintainer writes for everybody, for example whom to ask for a new password.
CREATE TABLE app_platform_texts (
  text_key varchar(40) PRIMARY KEY CHECK (text_key IN ('help_contact')),
  content varchar(200) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
