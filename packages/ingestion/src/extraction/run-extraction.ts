/**
 * One extraction (D-036, D-042): the model reads the PDF, calls lookup tools as it needs, and returns
 * the policy as strict JSON. Tool rounds are capped; on the last one tools are switched off so the
 * model must answer. Every tool call and round is logged for the extraction run.
 */
import type OpenAI from 'openai';
import { buildInput, buildInstructions, PROMPT_VERSION, type ExtractionDocument, type PromptField } from './prompt/build-prompt';
import { extractionOutputSchema, OUTPUT_SCHEMA_NAME } from './schema/output-schema';
import { TOOL_DEFINITIONS } from './tools/definitions';
import { dispatchToolCall, type ExtractionTools, type ToolCallLog } from './tools/dispatch';

export type ExtractionClient = Pick<OpenAI, 'responses'>;
export type ExtractionOptions = { model: string; reasoningEffort: 'low' | 'medium' | 'high'; maxRounds: number };
export type RoundLog = { ms: number; inputTokens: number; cachedTokens: number; outputTokens: number; reasoningTokens: number; toolCalls: number };
export type ExtractionResult = {
  output: unknown;
  model: string;
  promptVersion: string;
  rounds: RoundLog[];
  toolCalls: ToolCallLog[];
  totalMs: number;
};

/** The model didn't return a usable answer (refused, cut off, or not JSON). */
export class ExtractionError extends Error {
  override name = 'ExtractionError';
}

export const DEFAULT_OPTIONS: ExtractionOptions = { model: process.env.OPENAI_MODEL ?? 'gpt-6-luna', reasoningEffort: 'medium', maxRounds: 2 };

export async function runExtraction(
  deps: { client: ExtractionClient; tools: ExtractionTools; options?: Partial<ExtractionOptions> },
  input: { doc: ExtractionDocument; fields: readonly PromptField[] },
): Promise<ExtractionResult> {
  const options = { ...DEFAULT_OPTIONS, ...deps.options };
  const started = performance.now();
  const instructions = buildInstructions(input.fields);
  const rounds: RoundLog[] = [];
  const toolCalls: ToolCallLog[] = [];
  let next: unknown[] = buildInput(input.doc);
  let previous: string | undefined;

  for (let round = 1; round <= options.maxRounds; round++) {
    const t0 = performance.now();
    const res = await deps.client.responses.create({
      model: options.model,
      instructions,
      input: next as never,
      previous_response_id: previous,
      tools: TOOL_DEFINITIONS,
      tool_choice: round === options.maxRounds ? 'none' : 'auto',
      text: { format: { type: 'json_schema', name: OUTPUT_SCHEMA_NAME, schema: extractionOutputSchema(), strict: true } },
      reasoning: { effort: options.reasoningEffort },
    });
    const calls = res.output.filter((o) => o.type === 'function_call');
    rounds.push({
      ms: Math.round(performance.now() - t0),
      inputTokens: res.usage?.input_tokens ?? 0,
      cachedTokens: res.usage?.input_tokens_details?.cached_tokens ?? 0,
      outputTokens: res.usage?.output_tokens ?? 0,
      reasoningTokens: res.usage?.output_tokens_details?.reasoning_tokens ?? 0,
      toolCalls: calls.length,
    });
    if (!calls.length) return { output: parseOutput(res), model: res.model, promptVersion: PROMPT_VERSION, rounds, toolCalls, totalMs: Math.round(performance.now() - started) };

    const logs = await Promise.all(calls.map((c) => dispatchToolCall(deps.tools, c.name, c.arguments)));
    toolCalls.push(...logs);
    next = calls.map((c, i) => ({ type: 'function_call_output', call_id: c.call_id, output: JSON.stringify(logs[i]!.result) }));
    previous = res.id;
  }
  throw new ExtractionError(`no answer after ${options.maxRounds} rounds`);
}

function parseOutput(res: { status?: string | null; output_text: string; incomplete_details?: { reason?: string } | null }): unknown {
  if (res.status === 'incomplete') throw new ExtractionError(`response incomplete: ${res.incomplete_details?.reason ?? 'unknown reason'}`);
  try {
    return JSON.parse(res.output_text);
  } catch (err) {
    throw new ExtractionError('the model did not return JSON', { cause: err });
  }
}
