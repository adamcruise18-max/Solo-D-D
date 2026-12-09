// Test only: the golden replay (tools/replay.mjs) as one bundle for QuickJS.
import { replayAll } from '../../tools/replay.mjs';
globalThis.runReplay = () => JSON.stringify(replayAll());
