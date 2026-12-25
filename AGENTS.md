# Working on @kirick/lint

Keep this file in English. This package provides shared lint configurations and a CLI for consumer projects. Changes affect both CI runs and diagnostics while editing.

## Repository layout

- `configs/eslint.js` and `configs/oxlint.js` are the public configurations. The root config files apply them to this repository. Test the public exports when changing consumer behavior.
- `src/` contains the upgrade CLI. Edit its source and use `bun run build` to regenerate `dist/main.mjs`.
- `scripts/rules.ts` contains the shared comparison logic. Run `bun run rules` for Oxlint and `bun run rules:bun` for Bun. Add `--all` to include unsupported rules. The Bun report needs a runtime with the built-in linter, tested on Bun 1.5.0.

## Version pins and upgrade checks

Keep the versions in `package.json` and `bun.lock` in sync. Update this section when a compatibility constraint changes.

- **TypeScript 7.1.2** is the only compiler in the toolchain. Avoid installing TypeScript 6 alongside it. We use zero rules from the ESLint plugin in `typescript-eslint`. Version 8.76.0 of that package rejected TypeScript 7 at import time, and its experimental native backend still required TypeScript 6. Check the [upstream tracker](https://github.com/typescript-eslint/typescript-eslint/issues/13457) and test a clean install with a single compiler before reconsidering it.
- **eslint-parser-oxc 0.1.1** provides syntax parsing without loading the TypeScript compiler API. Its [adapter](https://github.com/TUTAMKHAMON/eslint-parser-oxc) pins `oxc-parser` 0.148.0 and uses the lightweight `@typescript-eslint/scope-manager`, `types` and `visitor-keys` packages. These are expected. Test token ranges, fixes and Vue diagnostics when upgrading. Known syntax gaps include `typeof this.#field` and `declare module "*" with { type: "text" }`. Recheck both against the new parser and Oxlint.
- **eslint-plugin-jsdoc 64.2.1** is the last release before 64.3.0 introduced a dependency on `@typescript-eslint/utils`. With JSDoc 65.8.6, that dependency pulled in `typescript-estree` and required TypeScript below 6.1. Bun installed it, but `npm ls typescript --all` reported an invalid peer. Before upgrading, inspect the dependency tree and compare the `flat/recommended-typescript` preset for JS, TS and Vue. Check `jsdoc/require-jsdoc` defaults and diagnostics on functions and overloads, even if the enabled rule names match.
- **Oxlint 1.98.0 and oxlint-tsgolint 7.1.2000** are the tested pair for type-aware checks. Verify that a known type error such as an unsafe assignment from `any` still triggers the expected rule with the local `typeAware` setting. Keep type-aware checks in Oxlint.

## Verification

1. Use Bun for dependency changes. Verify the lockfile with `bun install --frozen-lockfile` and inspect `npm ls typescript --all` for duplicate compilers or invalid peers.
2. Run `bun run lint`. It stops at the first failing stage. Run Biome, Oxlint, ESLint and `tsc --noEmit` separately when investigating failures. Compare rule IDs, severities and options before and after upgrades. Keep changes to lint policy separate from parser changes.
3. Check that JavaScript uses ESLint's default parser, TypeScript and TSX use Oxc, and Vue keeps `vue-eslint-parser` as its outer parser. Use a Vue component with a typed `<script setup lang="ts">` and a template expression. Verify that both script and template diagnostics appear at the right locations and disappear after edits.
4. For performance changes, measure a full CLI run and repeated diagnostics on unsaved TypeScript and Vue documents through the ESLint language server. Report cold start and warm latency separately.

## Rule migrations

Do not migrate `nursery` rules to Oxlint. The Oxlint report omits rules already present in the shared Oxlint config, including explicit `off` entries. The Bun report counts only native rules. Treat catalog matches as candidates and verify options, diagnostics and fixes before moving a rule.

Use all three exports from `@kirick/lint/oxlint` in the root config and in `src/create/oxlint.ts`. Check both newly generated configs and upgrades from the previous `plugins` and `rules` template. Preserve custom configs.

Treat the base Oxlint `rules` as the TypeScript defaults. Keep `jsdoc/require-param-type`, `jsdoc/require-returns-type` and `jsdoc/require-yields-type` off by default. Enable them at `warn` in `overrides` only for `.js`, `.mjs` and `.cjs`. A generator with `@yields A number` should warn only in those three formats. Adding `{number}` should clear the warning. Verify that `.ts`, `.mts`, `.cts`, `.tsx`, `.jsx` and `.vue` stay quiet.

### Overload checks when upgrading Oxlint

- **`eslint/no-dupe-class-members`** should flag two public methods with the same name in strict JavaScript. In TypeScript, two overload signatures followed by a single implementation should pass. Two implementations should fail even if Oxc reports the duplicate before the rule runs.
- **`eslint/func-names`** with `never` incorrectly flagged TypeScript overload signatures and `declare function` before [Oxlint 1.76.0](https://github.com/oxc-project/oxc/pull/24801). Both should pass. Verify that `const fn = function named() {};` still fails and a recursive function expression can reference its own name.

### ESLint rules to recheck on the next Oxlint upgrade

Oxlint 1.98.0 lists both rules as supported. Keep them in ESLint until the checks below pass. Run `bun run rules` and compare both linters on the same files using the shared configs.

- **`eslint/no-implicit-globals`** — Oxlint treated `.js` and `.ts` files without imports or exports as scripts, even in a package with `"type": "module"`. Check that a top-level function and a `var` declaration are accepted both with and without `export {}`. Verify that assigning to a read-only global such as `undefined` still produces an error.
- **`vue/define-props-declaration`** — Oxlint enforced `type-based` for `defineProps` but missed `defineModel`. In a Vue `<script setup lang="ts">` block, verify that `defineProps({ title: String })`, `defineModel()` and `defineModel({ type: String })` each produce an error. Their typed counterparts `defineProps<{ title: string }>()` and `defineModel<string>()` should pass.
