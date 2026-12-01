import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    nest: "src/nest.ts",
    express: "src/express.ts",
    fastify: "src/fastify.ts",
    prisma: "src/prisma.ts",
    drizzle: "src/drizzle.ts",
    matrix: "src/matrix.ts",
  },
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  tsconfig: "tsconfig.build.json",
  minify: true,
  treeshake: true,
  target: "es2022",
  external: ["@nestjs/common", "@nestjs/core", "fastify", "reflect-metadata", "drizzle-orm"],
});
