CREATE TABLE app_password_recovery_requests (
  username text PRIMARY KEY REFERENCES app_users(username) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
