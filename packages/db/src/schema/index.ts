/**
 * Database schema: lender policies, the field catalog and taxonomies. Application and match-result
 * tables are added with the matching engine. Columns are camelCase here and snake_case in Postgres.
 */
export * from './enums';
export * from './lenders';
export * from './documents';
export * from './fields';
export * from './taxonomy';
export * from './taxonomy-terms';
export * from './policy-versions';
export * from './programs';
export * from './rules';
export * from './unmapped-clauses';
export * from './businesses';
export * from './loan-applications';
export * from './field-values';
export * from './underwriting-runs';
export * from './match-results';
