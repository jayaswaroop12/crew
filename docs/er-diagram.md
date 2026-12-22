# ER Diagram

PostgreSQL tables after Day 2 (Flyway migrations V1 to V3). All ids are `BIGINT` numbers created by
PostgreSQL. All times are stored with a time zone.

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o{ communities : "creates"
    users ||--o{ community_members : "joins as"
    communities ||--o{ community_members : "has"
    communities ||--o{ events : "contains"
    users ||--o{ events : "creates"
    events ||--o{ rsvps : "receives"
    users ||--o{ rsvps : "answers"
    communities ||--o{ activity_log : "records"
    users ||--o{ activity_log : "performs"

    users {
        bigint id PK
        varchar name
        varchar email UK "small letters only"
        varchar password_hash "BCrypt"
        boolean email_verified
        timestamptz created_at
    }
    refresh_tokens {
        bigint id PK
        bigint user_id FK
        varchar token_hash UK
        timestamptz expires_at
        boolean revoked
    }
    communities {
        bigint id PK
        varchar name
        varchar description "optional"
        varchar invite_code UK
        bigint created_by FK
        timestamptz created_at
    }
    community_members {
        bigint id PK
        bigint community_id FK
        bigint user_id FK
        varchar role "OWNER, ADMIN or MEMBER"
        timestamptz joined_at
    }
    events {
        bigint id PK
        bigint community_id FK
        varchar title
        varchar description "optional"
        varchar venue
        timestamptz event_date
        numeric budget "optional"
        bigint created_by FK
        timestamptz created_at
    }
    rsvps {
        bigint id PK
        bigint event_id FK
        bigint user_id FK
        varchar status "GOING, MAYBE or NOT_GOING"
        timestamptz updated_at
    }
    activity_log {
        bigint id PK
        bigint community_id FK
        bigint user_id FK
        varchar action
        timestamptz created_at
    }
```

`PK` = primary key, `FK` = foreign key, `UK` = unique. `||--o{` means one to many.

## Rules enforced by the database

| Rule | How |
|---|---|
| One account per email, ignoring capital letters | Unique `email` + lowercase check |
| A user joins a community only once | Unique `community_id` + `user_id` |
| At most one OWNER per community | Partial unique index where `role = 'OWNER'` |
| One RSVP per user per event | Unique `event_id` + `user_id` |
| Only valid roles and RSVP answers | Check constraints |
| Budget cannot be negative | Check constraint |
| Deleting a community deletes its members, events, RSVPs and activity | `ON DELETE CASCADE` |
