-- Money that one person paid for several people
CREATE TABLE expenses (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    community_id BIGINT         NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
    title        VARCHAR(150)   NOT NULL,
    amount       NUMERIC(12, 2) NOT NULL,
    paid_by      BIGINT         NOT NULL REFERENCES users (id),
    expense_date DATE           NOT NULL,
    split_type   VARCHAR(10)    NOT NULL,
    created_by   BIGINT         NOT NULL REFERENCES users (id),
    created_at   TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT ck_expenses_amount_positive CHECK (amount > 0),
    CONSTRAINT ck_expenses_split_type CHECK (split_type IN ('EQUAL', 'EXACT', 'PERCENT'))
);

CREATE INDEX ix_expenses_community_date ON expenses (community_id, expense_date DESC);
CREATE INDEX ix_expenses_paid_by ON expenses (paid_by);

-- The part of an expense that each person has to carry
CREATE TABLE expense_splits (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    expense_id BIGINT         NOT NULL REFERENCES expenses (id) ON DELETE CASCADE,
    user_id    BIGINT         NOT NULL REFERENCES users (id),
    amount     NUMERIC(12, 2) NOT NULL,
    percentage NUMERIC(5, 2), -- only for PERCENT
    CONSTRAINT uq_expense_splits_expense_user UNIQUE (expense_id, user_id),
    CONSTRAINT ck_expense_splits_amount_not_negative CHECK (amount >= 0)
);

CREATE INDEX ix_expense_splits_user_id ON expense_splits (user_id);

-- Money that one person gave to another to settle a debt
CREATE TABLE settlements (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    community_id BIGINT         NOT NULL REFERENCES communities (id) ON DELETE CASCADE,
    from_user    BIGINT         NOT NULL REFERENCES users (id),
    to_user      BIGINT         NOT NULL REFERENCES users (id),
    amount       NUMERIC(12, 2) NOT NULL,
    created_at   TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT ck_settlements_amount_positive CHECK (amount > 0),
    CONSTRAINT ck_settlements_two_people CHECK (from_user <> to_user)
);

CREATE INDEX ix_settlements_community_created ON settlements (community_id, created_at DESC);
CREATE INDEX ix_settlements_from_user ON settlements (from_user);
CREATE INDEX ix_settlements_to_user ON settlements (to_user);

-- A view is a saved query. The sum of a person's entries is their balance:
-- above zero they get money back, below zero they owe money.
CREATE VIEW balance_entries AS
SELECT community_id, paid_by AS user_id, amount FROM expenses
UNION ALL
SELECT e.community_id, s.user_id, -s.amount FROM expense_splits s JOIN expenses e ON e.id = s.expense_id
UNION ALL
SELECT community_id, from_user, amount FROM settlements
UNION ALL
SELECT community_id, to_user, -amount FROM settlements;
