import esbuild from "esbuild";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

esbuild
  .build({
    entryPoints: ["packages/cli/src/index.ts"],
    bundle: true,
    outfile: "dist/cli.js",
    platform: "node",
    format: "esm",
    target: "node20",
    external: ["ink", "react"],
    banner: {
      js: "#!/usr/bin/env node\n",
    },
  })
  .catch(() => process.exit(1));
