import {
  mkdir,
  readdir,
  rm,
  readFile,
  writeFile,
} from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";


const root = new URL("./", import.meta.url);
const output = new URL("dist/", root);
await rm(output, {
  recursive: true,
  force: true,
});
await mkdir(output, { recursive: true });
await writeFile(new URL("package.json", output), '{"type":"module"}\n');

for (const directory of [
  "http",
  "query",
]) {
  const files = await readdir(new URL(`${directory}/`, root), { recursive: true });
  for (const file of files) {
    if (!file.endsWith(".ts")) continue;

    const source = await readFile(new URL(`${directory}/${file}`, root), "utf8");
    const target = new URL(`${directory}/${file.replace(/\.ts$/, ".js")}`, output);
    await mkdir(new URL("./", target), { recursive: true });
    await writeFile(target, stripTypeScriptTypes(source));
  }
}
