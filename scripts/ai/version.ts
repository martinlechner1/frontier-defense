/** Which game a trained AI knows. Rules and values count, but not how the game looks. */

export async function gameVersion(): Promise<string> {
  const parts: string[] = [];
  for (const folder of ["data", "src/sim"]) {
    const names = [...Deno.readDirSync(folder)].map(({ name }) => name).sort();
    for (const name of names) parts.push(name, Deno.readTextFileSync(`${folder}/${name}`));
  }
  const text = new TextEncoder().encode(parts.join("\n"));
  return new Uint8Array(await crypto.subtle.digest("SHA-256", text)).toHex().slice(0, 8);
}
