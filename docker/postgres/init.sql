-- Runs once, on first start of an empty data volume.
-- The app database (lender_match) is created by POSTGRES_DB; Hatchet gets its own role and database.
CREATE ROLE hatchet WITH LOGIN PASSWORD 'hatchet';
CREATE DATABASE hatchet OWNER hatchet;
