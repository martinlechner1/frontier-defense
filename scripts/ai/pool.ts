/** Spreads jobs over several cores. */

import type { Job } from "./worker.ts";

export function createPool(size: number) {
  const url = new URL("./worker.ts", import.meta.url);
  const workers = Array.from({ length: size }, () => new Worker(url, { type: "module" }));
  const idle = [...workers];
  const waiting: { job: Job; done: (result: unknown) => void }[] = [];
  const next = () => {
    while (idle.length > 0 && waiting.length > 0) {
      const worker = idle.pop()!;
      const { job, done } = waiting.shift()!;
      worker.onmessage = (event) => {
        idle.push(worker);
        done(event.data);
        next();
      };
      worker.onerror = (event) => {
        throw new Error(`a worker failed: ${event.message}`);
      };
      worker.postMessage(job);
    }
  };
  return {
    run: <T>(job: Job) =>
      new Promise<T>((done) => {
        waiting.push({ job, done: done as (result: unknown) => void });
        next();
      }),
    close: () => workers.forEach((worker) => worker.terminate()),
  };
}
