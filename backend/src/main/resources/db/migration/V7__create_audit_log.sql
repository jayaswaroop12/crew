-- Security events: logins, refused access, role changes. Never contains passwords, codes, tokens or typed emails
CREATE TABLE audit_log (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event      VARCHAR(30) NOT NULL,
    user_id    BIGINT, -- no foreign key on purpose: an entry must stay when the account is deleted
    ip_address VARCHAR(45) NOT NULL,
    details    VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- For "what happened to this account?" and for deleting old entries
CREATE INDEX ix_audit_log_user_id ON audit_log (user_id, id DESC);
CREATE INDEX ix_audit_log_created_at ON audit_log (created_at);
