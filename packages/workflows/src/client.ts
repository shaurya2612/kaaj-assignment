import { HatchetClient } from '@hatchet-dev/typescript-sdk/v1';

/**
 * Shared Hatchet client. Reads its config from the environment:
 * HATCHET_CLIENT_TOKEN, HATCHET_CLIENT_HOST_PORT, HATCHET_CLIENT_TLS_STRATEGY (see .env.example).
 */
export const hatchet = HatchetClient.init();
