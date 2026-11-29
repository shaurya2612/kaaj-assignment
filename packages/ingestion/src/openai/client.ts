/** The OpenAI client, created here so other packages use this package's copy of the SDK. */
import OpenAI from 'openai';

export type OpenAIClient = OpenAI;
export const createOpenAIClient = (): OpenAIClient => new OpenAI();
