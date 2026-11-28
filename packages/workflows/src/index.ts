// Hatchet workflow definitions (ingest-policy, later underwrite).
export { hatchet } from './client';
export { spikeChild, spikeFanout } from './spike/spike-fanout';
export type { SpikeInput } from './spike/spike-fanout';

/** Everything the worker should register. */
import { spikeChild, spikeFanout } from './spike/spike-fanout';
export const allWorkflows = [spikeFanout, spikeChild];
