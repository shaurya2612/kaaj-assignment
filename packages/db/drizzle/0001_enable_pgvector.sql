-- pgvector for embedding search (D-037). Must run before the migration that adds halfvec columns.
CREATE EXTENSION IF NOT EXISTS vector;
