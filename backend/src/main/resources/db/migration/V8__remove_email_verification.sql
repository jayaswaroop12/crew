-- New users log in right after registering, so nobody needs to verify an email address any more
DROP TABLE email_verification_tokens;
ALTER TABLE users DROP COLUMN email_verified;
