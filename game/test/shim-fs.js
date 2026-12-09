// Test only: the replay tool reads the place list with fs; in QuickJS it comes from a global.
export const readFileSync = (f) => { if (/places\.js$/.test(String(f))) return globalThis.__PLACES_SRC; throw new Error('no fs: ' + f); };
export const writeFileSync = () => { throw new Error('no fs'); };
export const existsSync = () => false;
export const mkdirSync = () => {};
