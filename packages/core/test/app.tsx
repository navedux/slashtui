export {keys, openApp as open, runAsLog} from '../src/testing/index.js';

process.setMaxListeners(0); // many apps at once in one process, only here

export const wait = (ms: number) =>
  new Promise(done => {
    setTimeout(done, ms);
  });
