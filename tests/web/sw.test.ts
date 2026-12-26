import { assertEquals } from "@std/assert";

const SOURCE = Deno.readTextFileSync(new URL("../../src/web/static/sw.js", import.meta.url));

type Handler = (event: unknown) => void;

/** One browser: its stored files stay while versions of the worker come and go. */
function createBrowser() {
  const stored = new Map<string, Map<string, Response>>();
  const keyOf = (request: Request | string) => typeof request === "string" ? request : request.url;
  const caches = {
    open(name: string) {
      const files = stored.get(name) ?? new Map<string, Response>();
      stored.set(name, files);
      return Promise.resolve({
        addAll(requests: { file: string; version: string }[]) {
          for (const { file, version } of requests) files.set(file, new Response(version));
          return Promise.resolve();
        },
        match: (request: Request | string) => Promise.resolve(files.get(keyOf(request))?.clone()),
        put: (request: string, response: Response) =>
          Promise.resolve(void files.set(request, response)),
      });
    },
    has: (name: string) => Promise.resolve(stored.has(name)),
    keys: () => Promise.resolve([...stored.keys()]),
    delete: (name: string) => Promise.resolve(stored.delete(name)),
  };

  /** Installs a version, as browsers do in the background while the game is open. */
  async function publish(version: string) {
    const handlers = new Map<string, Handler>();
    const self = {
      addEventListener: (name: string, handler: Handler) => handlers.set(name, handler),
      skipWaiting: () => Promise.resolve(),
    };
    const FakeRequest = function (file: string) {
      return { file, version };
    };
    const source = SOURCE.replace('"VERSION"', JSON.stringify(version))
      .replace('["FILES"]', '["game"]');
    new Function("self", "caches", "Request", "fetch", source)(
      self,
      caches,
      FakeRequest,
      () => Promise.resolve(new Response("from the network")),
    );
    const send = async (name: string, event: Record<string, unknown> = {}) => {
      const work: Promise<unknown>[] = [];
      handlers.get(name)!({ ...event, waitUntil: (part: Promise<unknown>) => work.push(part) });
      await Promise.all(work);
    };
    await send("install");
    await send("activate");
    return {
      async load(): Promise<string> {
        let answer: Promise<Response> | undefined;
        handlers.get("fetch")!({
          request: { method: "GET", url: "game" },
          respondWith: (response: Promise<Response>) => answer = response,
        });
        return (await answer!).text();
      },
      async tell(data: string): Promise<unknown[]> {
        const answers: unknown[] = [];
        await send("message", { data, source: { postMessage: (m: unknown) => answers.push(m) } });
        return answers;
      },
    };
  }
  return { publish, stored };
}

Deno.test("the first version is used at once, and no update is offered", async () => {
  const worker = await createBrowser().publish("a");
  assertEquals(await worker.load(), "a");
  assertEquals(await worker.tell("is there an update?"), []);
});

Deno.test("a new version waits until the page asks for it, however often it is opened", async () => {
  const { publish } = createBrowser();
  await publish("a");
  const worker = await publish("b");
  assertEquals([await worker.load(), await worker.load()], ["a", "a"]);
  assertEquals(await worker.tell("is there an update?"), ["update ready"]);
  assertEquals(await worker.load(), "a");
  assertEquals(await worker.tell("update"), ["updated"]);
  assertEquals(await worker.load(), "b");
  assertEquals(await worker.tell("is there an update?"), []);
});

Deno.test("a broken version is replaced at the next start, even during a run (FR-037)", async () => {
  const { publish, stored } = createBrowser();
  // On phones, its battle map disappeared, so that nobody could finish the battle and reach the update button.
  const broken = "1b499b75bad8";
  await publish(broken);
  const worker = await publish("b");
  assertEquals(await worker.load(), "b");
  assertEquals(await worker.tell("is there an update?"), []);
  assertEquals([...stored.keys()].filter((name) => name.endsWith(broken)), []);
  // The next one waits again.
  assertEquals(await (await publish("c")).load(), "b");
});

Deno.test("after several new versions, only the newest one is left waiting", async () => {
  const { publish, stored } = createBrowser();
  await publish("a");
  await publish("b");
  const worker = await publish("c");
  assertEquals(await worker.load(), "a");
  assertEquals([...stored.keys()].filter((name) => name.endsWith("-b")), []);
  await worker.tell("update");
  assertEquals(await worker.load(), "c");
  assertEquals([...stored.keys()].filter((name) => name.endsWith("-a")), []);
});

Deno.test("pages from before versions could wait get the new one, as they reload by themselves", async () => {
  const { publish, stored } = createBrowser();
  stored.set("frontier-defense-old", new Map([["game", new Response("old")]]));
  const worker = await publish("a");
  assertEquals(await worker.load(), "a");
  assertEquals(stored.has("frontier-defense-old"), false);
});

Deno.test("if the browser has deleted the version in use, the newest one is used", async () => {
  const { publish, stored } = createBrowser();
  await publish("a");
  const worker = await publish("b");
  stored.delete("frontier-defense-a");
  assertEquals(await worker.load(), "b");
  assertEquals(await worker.tell("is there an update?"), []);
});
