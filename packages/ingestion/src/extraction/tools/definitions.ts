/** The read-only lookup tools the extraction model can call (D-036), as strict function definitions. */
import { FIELD_GROUPS, TAXONOMY_KINDS } from '@lender-match/core';
import { arr, nullable, obj, oneOfStrings, str, type JsonSchema } from '../schema/json-schema';

type FunctionTool = { type: 'function'; name: string; description: string; strict: true; parameters: JsonSchema };
const tool = (name: string, description: string, parameters: JsonSchema): FunctionTool => ({ type: 'function', name, description, strict: true, parameters });

export const TOOL_DEFINITIONS: FunctionTool[] = [
  tool(
    'search_taxonomy',
    'Find industry and equipment codes for lender terms. Pass every term you need in one call, each exactly as written. ' +
      'Use kind "any" unless the document says which list a term belongs to. Exact label or synonym matches come first (score 1); ' +
      'the rest are the closest codes by meaning. Returns up to 8 candidates per term.',
    obj({ queries: arr(obj({ kind: oneOfStrings([...TAXONOMY_KINDS, 'any']), term: str() })) }),
  ),
  tool(
    'browse_taxonomy',
    'List the codes directly under a parent code (or the top-level codes when parent is null), with how many children each has. ' +
      'Use it when search finds nothing that means the same thing.',
    obj({ kind: oneOfStrings(TAXONOMY_KINDS), parent: nullable(str()) }),
  ),
  tool(
    'search_fields',
    'Find existing fields for lender requirements. For each, pass the lender phrase exactly as written and your own short ' +
      'description of the data point it checks, written using the surrounding document. Exact label matches come first.',
    obj({ queries: arr(obj({ phrase: str(), description: nullable(str()) })) }),
  ),
  tool(
    'list_fields',
    'List every field in one group (business, deal, guarantor, credit, loan or equipment). Use it when search finds nothing suitable.',
    obj({ group: oneOfStrings(FIELD_GROUPS) }),
  ),
];
