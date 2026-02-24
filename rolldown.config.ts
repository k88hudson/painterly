import { defineConfig } from "rolldown";
import { isolatedDeclarationPlugin } from "rolldown/experimental";

export default defineConfig({
  input: "./src/index.ts",
  plugins: [isolatedDeclarationPlugin()],
  output: [
    {
      format: "esm",
      dir: "./dist",
      entryFileNames: "[name].mjs",
      sourcemap: true,
    },
    {
      format: "cjs",
      dir: "./dist",
      entryFileNames: "[name].cjs",
      sourcemap: true,
    },
  ],
});
