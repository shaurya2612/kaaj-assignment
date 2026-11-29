/** Core questions that may be left blank on purpose (D-080): a blank PayNet sends lenders to their no-PayNet cut-offs, and an open bankruptcy has no discharge date. */
export const OPTIONAL_CORE_FIELDS: ReadonlySet<string> = new Set(['credit.paynet', 'guarantor.bankruptcy_discharge_date']);
