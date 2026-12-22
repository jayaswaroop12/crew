-- Groups of friends ("crews")
CREATE TABLE communities (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(1000),
    invite_code VARCHAR(32)  NOT NULL,
    created_by  BIGINT       NOT NULL REFERENCES users (id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_communities_invite_code UNIQUE (invite_code)
);

-- Who is in which community, and with which role
CREATE TABLE community_members (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    community_id BIGINT      NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
    user_id      BIGINT      NOT NULL REFERENCES users (id),
    role         VARCHAR(10) NOT NULL,
    joined_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_community_members_community_user UNIQUE (community_id, user_id),
    CONSTRAINT ck_community_members_role CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER'))
);

CREATE INDEX ix_community_members_user_id ON community_members (user_id);

-- At most one OWNER in each community
CREATE UNIQUE INDEX uq_community_members_one_owner ON community_members (community_id) WHERE role = 'OWNER';
