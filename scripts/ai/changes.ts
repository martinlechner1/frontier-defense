/** The game with other values, to try them out. The files in data/ stay as they are. */

import { files } from "../../src/data.ts";
import { type Content, validateContent } from "../../src/sim/content.ts";

type Node = Record<string, unknown>;
const isNode = (value: unknown): value is Node => typeof value === "object" && value !== null;

/** Each change names the file, the id of an entry if there are several, and the field: towers.nitro.price=150 */
export function changedContent(changes: readonly string[]): Content {
  const copy = structuredClone(files) as Node;
  for (const change of changes) apply(copy, change);
  const result = validateContent(copy as typeof files);
  if ("errors" in result) throw new Error(result.errors.join("\n"));
  return result.content;
}

function apply(root: Node, change: string) {
  const [path, value] = change.split("=");
  if (!path || value === undefined) throw new Error(`${change}: there is no new value`);
  const names = path.split(".");
  const last = names.pop()!;
  let node: unknown = root;
  for (const name of names) {
    node = childOf(node, name);
    if (!isNode(node)) throw new Error(`${change}: there is no "${name}"`);
  }
  if (!isNode(node) || !(last in node)) throw new Error(`${change}: there is no "${last}"`);
  node[last] = JSON.parse(value);
}

/** By name, by place, or by the id of an entry, also of upgrades within other towers. */
function childOf(node: unknown, name: string): unknown {
  if (!isNode(node)) return undefined;
  if (name in node) return node[name];
  if (!Array.isArray(node)) return undefined;
  for (const entry of node) {
    if (entry.id === name) return entry;
    const found = entry.upgrades && childOf(entry.upgrades, name);
    if (found) return found;
  }
}
