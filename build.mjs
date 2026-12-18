import { build } from "esbuild";
import { cpSync } from "node:fs";
cpSync("src", "dist", { recursive: true, filter: (p) => !p.endsWith(".js") });
for (const name of ["dm-sans", "nunito"]) {
  const root = "node_modules/@fontsource-variable/" + name;
  cpSync(
    root + "/files/" + name + "-latin-wght-normal.woff2",
    "dist/" + name + ".woff2",
  );
  cpSync(root + "/LICENSE", "dist/" + name + ".txt");
}
await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  minify: true,
  outfile: "dist/app.js",
  target: "chrome110",
});
for (const lib of ["fflate", "lucide", "mediabunny"])
  cpSync("node_modules/" + lib + "/LICENSE", "dist/" + lib + ".txt");
