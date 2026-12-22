-- Plans made inside a community
CREATE TABLE events (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    community_id BIGINT       NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
    title        VARCHAR(150) NOT NULL,
    description  VARCHAR(2000),
    venue        VARCHAR(200) NOT NULL,
    event_date   TIMESTAMPTZ  NOT NULL,
    budget       NUMERIC(12, 2),
    created_by   BIGINT       NOT NULL REFERENCES users (id),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_events_budget_not_negative CHECK (budget >= 0)
);

CREATE INDEX ix_events_community_date ON events (community_id, event_date);

-- One answer per user per event
CREATE TABLE rsvps (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id   BIGINT      NOT NULL REFERENCES events (id) ON DELETE CASCADE,
    user_id    BIGINT      NOT NULL REFERENCES users (id),
    status     VARCHAR(10) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_rsvps_event_user UNIQUE (event_id, user_id),
    CONSTRAINT ck_rsvps_status CHECK (status IN ('GOING', 'MAYBE', 'NOT_GOING'))
);

CREATE INDEX ix_rsvps_user_id ON rsvps (user_id);

-- Recent actions shown in the community feed
CREATE TABLE activity_log (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    community_id BIGINT       NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
    user_id      BIGINT       NOT NULL REFERENCES users (id),
    action       VARCHAR(255) NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX ix_activity_log_community_created ON activity_log (community_id, created_at DESC);
