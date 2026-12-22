-- 6-digit codes that prove an email address. Only a hash is saved, never the code itself
CREATE TABLE email_verification_tokens (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    code_hash   VARCHAR(64) NOT NULL,
    wrong_tries INTEGER     NOT NULL DEFAULT 0,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_email_verification_tokens_user_id ON email_verification_tokens (user_id);

-- 6-digit codes for choosing a new password
CREATE TABLE password_reset_tokens (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    code_hash   VARCHAR(64) NOT NULL,
    wrong_tries INTEGER     NOT NULL DEFAULT 0,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_password_reset_tokens_user_id ON password_reset_tokens (user_id);

-- Messages behind the bell. Each row belongs to one person
CREATE TABLE notifications (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id      BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    community_id BIGINT       NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
    type         VARCHAR(10)  NOT NULL,
    target_id    BIGINT, -- the event, poll or expense to open. Empty if there is none
    message      VARCHAR(500) NOT NULL,
    is_read      BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_notifications_type CHECK (type IN ('EVENT', 'POLL', 'EXPENSE', 'PAYMENT', 'ROLE', 'REMOVED'))
);

CREATE INDEX ix_notifications_user_id ON notifications (user_id, id DESC);
CREATE INDEX ix_notifications_community_id ON notifications (community_id);
-- The bell counts only unread rows, so this small index is enough for it
CREATE INDEX ix_notifications_unread ON notifications (user_id) WHERE NOT is_read;

-- Accounts from before this rule stay usable
UPDATE users SET email_verified = TRUE;
