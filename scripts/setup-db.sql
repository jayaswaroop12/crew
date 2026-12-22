-- Run by setup-db.ps1. Do not put passwords in this file.
\getenv app_password CREW_DB_PASSWORD

-- Create the user only if it does not exist (\gexec runs the text that SELECT returns)
SELECT 'CREATE ROLE crew_app LOGIN'
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crew_app') \gexec

-- A normal user: cannot create databases or other users
ALTER ROLE crew_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_password';

-- Create the database only if it does not exist
SELECT 'CREATE DATABASE crew_db OWNER crew_app'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'crew_db') \gexec

-- Other database users cannot connect to crew_db
REVOKE ALL ON DATABASE crew_db FROM PUBLIC;
