/** Builds after every change and serves dist/ to this computer and the local network. */

import { serveDir } from "@std/http/file-server";

const PORT = 5180;

async function build() {
  const { success } = await new Deno.Command("deno", {
    args: ["task", "--quiet", "build", "--dev"],
    stdout: "inherit",
    stderr: "inherit",
  }).output();
  console.log(success ? "Built. Reload the page to see the change." : "The build failed.");
}

await build();
Deno.serve(
  {
    hostname: "0.0.0.0",
    port: PORT,
    onListen() {
      console.log(`This computer: http://localhost:${PORT}`);
      for (const { family, address, name } of Deno.networkInterfaces()) {
        const isLocal = name === "lo" || /^(docker|br-|veth)/.test(name);
        if (family === "IPv4" && !isLocal) console.log(`Phone:         http://${address}:${PORT}`);
      }
    },
  },
  (request) =>
    serveDir(request, { fsRoot: "dist", quiet: true, headers: ["cache-control: no-store"] }),
);

let waiting: number | undefined;
for await (const _ of Deno.watchFs(["src", "data"])) {
  clearTimeout(waiting);
  waiting = setTimeout(build, 150);
}
