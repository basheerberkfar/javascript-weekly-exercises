# Week 4 – Strict TypeScript

Use Node.js 20 or newer. From week-4, run:

    npm ci
    npm test

The test script runs tsc before Node's test runner. Run npm run build to compile only.
The first test in checks/run.mjs reuses the Week 3 inventory test against the compiled module.

## Compiler settings

- strict enables stricter checks, including errors for implicit any and checks for null and undefined. Explicit any is also avoided in this code.
- target selects ES2022 as the JavaScript version to emit.
- rootDir sets src as the base for output paths. The include list selects the TypeScript files to compile.
- outDir puts generated files in dist, keeping them separate from the source.
- sourceMap generates .js.map files so a debugger can point to the original TypeScript lines.
- NodeNext follows Node's module rules. The .js imports refer to the files Node runs after compilation.
- noEmitOnError prevents new output when compilation fails.

## Try a type error

In src/examples.ts, replace 'price' in productPrice with 'cost'. Run npm run build.
The compiler rejects 'cost' because it is not a key of Product. Change it back before running npm test.
