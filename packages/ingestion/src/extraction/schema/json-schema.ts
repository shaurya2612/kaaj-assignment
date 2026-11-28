/** Small builders for OpenAI strict JSON schemas: every property required, no extra properties. */
export type JsonSchema = Record<string, unknown>;

export const str = (): JsonSchema => ({ type: 'string' });
export const num = (): JsonSchema => ({ type: 'number' });
export const int = (): JsonSchema => ({ type: 'integer' });
export const nullable = (schema: JsonSchema): JsonSchema => ({ anyOf: [schema, { type: 'null' }] });
export const oneOfStrings = (values: readonly string[]): JsonSchema => ({ type: 'string', enum: [...values] });
export const arr = (items: JsonSchema): JsonSchema => ({ type: 'array', items });
export const ref = (name: string): JsonSchema => ({ $ref: `#/$defs/${name}` });

/** An object whose properties are all required and which allows nothing else (strict mode). */
export const obj = (properties: Record<string, JsonSchema>, description?: string): JsonSchema => ({
  type: 'object',
  ...(description ? { description } : {}),
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
