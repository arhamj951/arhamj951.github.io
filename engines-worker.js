// Runs the speed tests off the main thread, so the page never freezes. Only the work itself is timed.
import { tests } from './engines.js';
const ready = {}, last = {};
onmessage = ({ data: { name, file } }) => {
  const test = ready[name] ??= tests[name]();
  if (file) { postMessage({ name, file: test.file(last[name]) }); return; }
  const from = performance.now();
  last[name] = test.run();
  const ms = performance.now() - from;
  postMessage({ name, ms, ...test.report(last[name]) });
};
