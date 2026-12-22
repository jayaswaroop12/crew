-- Questions that a community votes on
CREATE TABLE polls (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    community_id    BIGINT       NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
    question        VARCHAR(200) NOT NULL,
    multiple_choice BOOLEAN      NOT NULL,
    anonymous       BOOLEAN      NOT NULL,
    deadline        TIMESTAMPTZ  NOT NULL,
    created_by      BIGINT       NOT NULL REFERENCES users (id),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX ix_polls_community_created ON polls (community_id, created_at DESC);

-- The answers people can choose from, in order
CREATE TABLE poll_options (
    id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    poll_id  BIGINT       NOT NULL REFERENCES polls (id) ON DELETE CASCADE,
    label    VARCHAR(100) NOT NULL,
    position INTEGER      NOT NULL,
    CONSTRAINT uq_poll_options_position UNIQUE (poll_id, position),
    CONSTRAINT uq_poll_options_id_poll UNIQUE (id, poll_id) -- needed by the foreign key of poll_votes
);

-- One row for each option a person chose
CREATE TABLE poll_votes (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    poll_id    BIGINT      NOT NULL,
    option_id  BIGINT      NOT NULL,
    user_id    BIGINT      NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_poll_votes_option_user UNIQUE (option_id, user_id),
    -- The option must belong to the same poll
    CONSTRAINT fk_poll_votes_option FOREIGN KEY (option_id, poll_id)
        REFERENCES poll_options (id, poll_id) ON DELETE CASCADE
);

CREATE INDEX ix_poll_votes_poll_user ON poll_votes (poll_id, user_id);
CREATE INDEX ix_poll_votes_user_id ON poll_votes (user_id);
