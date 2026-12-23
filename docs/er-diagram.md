# ER Diagram

The 17 PostgreSQL tables after Day 30 (Flyway migrations V1 to V7). All ids are `BIGINT` numbers created by
PostgreSQL. All times are stored with a time zone.

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o{ email_verification_tokens : "receives"
    users ||--o{ password_reset_tokens : "receives"
    users ||--o{ notifications : "is told"
    communities ||--o{ notifications : "is about"
    users ||--o{ communities : "creates"
    users ||--o{ community_members : "joins as"
    communities ||--o{ community_members : "has"
    communities ||--o{ events : "contains"
    users ||--o{ events : "creates"
    events ||--o{ rsvps : "receives"
    users ||--o{ rsvps : "answers"
    communities ||--o{ activity_log : "records"
    users ||--o{ activity_log : "performs"
    communities ||--o{ polls : "asks"
    users ||--o{ polls : "creates"
    polls ||--|{ poll_options : "offers"
    poll_options ||--o{ poll_votes : "receives"
    users ||--o{ poll_votes : "casts"
    communities ||--o{ expenses : "shares"
    users ||--o{ expenses : "pays"
    expenses ||--|{ expense_splits : "is split into"
    users ||--o{ expense_splits : "carries"
    communities ||--o{ settlements : "records"
    users ||--o{ settlements : "pays or receives"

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
    email_verification_tokens {
        bigint id PK
        bigint user_id FK
        varchar code_hash "never the code itself"
        integer wrong_tries "5 at most"
        timestamptz expires_at
        timestamptz created_at
    }
    password_reset_tokens {
        bigint id PK
        bigint user_id FK
        varchar code_hash "never the code itself"
        integer wrong_tries "5 at most"
        timestamptz expires_at
        timestamptz created_at
    }
    notifications {
        bigint id PK
        bigint user_id FK "who receives it"
        bigint community_id FK
        varchar type "EVENT, POLL, EXPENSE, PAYMENT, ROLE or REMOVED"
        bigint target_id "the event, poll or expense to open"
        varchar message
        boolean is_read
        timestamptz created_at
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
    polls {
        bigint id PK
        bigint community_id FK
        varchar question
        boolean multiple_choice
        boolean anonymous
        timestamptz deadline
        bigint created_by FK
        timestamptz created_at
    }
    poll_options {
        bigint id PK
        bigint poll_id FK
        varchar label
        integer position "0 is the first option"
    }
    poll_votes {
        bigint id PK
        bigint poll_id FK
        bigint option_id FK
        bigint user_id FK "never shown for anonymous polls"
        timestamptz created_at
    }
    expenses {
        bigint id PK
        bigint community_id FK
        varchar title
        numeric amount "rupees and paise"
        bigint paid_by FK
        date expense_date
        varchar split_type "EQUAL, EXACT or PERCENT"
        bigint created_by FK
        timestamptz created_at
    }
    expense_splits {
        bigint id PK
        bigint expense_id FK
        bigint user_id FK
        numeric amount "this person's share"
        numeric percentage "only for PERCENT"
    }
    settlements {
        bigint id PK
        bigint community_id FK
        bigint from_user FK "who paid"
        bigint to_user FK "who received"
        numeric amount
        timestamptz created_at
    }
    audit_log {
        bigint id PK
        varchar event "LOGIN_FAILED, ACCESS_DENIED, ROLE_CHANGED, ..."
        bigint user_id "null if unknown, no foreign key"
        varchar ip_address
        varchar details "never a password, code, token or typed email"
        timestamptz created_at
    }
```

`PK` = primary key, `FK` = foreign key, `UK` = unique. `||--o{` means one to many.

## The audit log stands alone

`activity_log` is for members ("Asha created an event"). `audit_log` is for security ("wrong password for user 17 from
this address"). Its `user_id` has no foreign key on purpose, so an entry stays even if the account is deleted. Entries
are removed after 90 days.

## Balances are calculated, not stored

`balance_entries` is a **view**: a saved query that looks like a table. It lists every plus and minus of a person:
what they paid, minus their shares, plus what they paid back, minus what they received. The sum is the balance.
Because nothing is stored twice, a balance can never be out of date.

## Rules enforced by the database

| Rule | How |
|---|---|
| One account per email, ignoring capital letters | Unique `email` + lowercase check |
| A user joins a community only once | Unique `community_id` + `user_id` |
| At most one OWNER per community | Partial unique index where `role = 'OWNER'` |
| One RSVP per user per event | Unique `event_id` + `user_id` |
| A person can choose an option only once | Unique `option_id` + `user_id` |
| A vote belongs to an option of the same poll | Foreign key on `option_id` + `poll_id` |
| A person has only one share of an expense | Unique `expense_id` + `user_id` |
| Nobody can pay themselves | Check constraint on `from_user` and `to_user` |
| Only valid roles, RSVP answers and split types | Check constraints |
| Expenses and payments are more than zero; budgets and shares are not negative | Check constraints |
| Deleting a community deletes its members, events, RSVPs, polls, votes, expenses, payments and activity | `ON DELETE CASCADE` |
