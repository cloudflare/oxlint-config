# @cloudflare/oxlint-config

Shared Oxlint config for JavaScript and TypeScript projects. It builds on
[@nkzw/oxlint-config](https://github.com/nkzw-tech/oxlint-config) and adds
rules for type safety, promise handling, and type-only imports.

## Usage

Use Node.js 22.18 or later on the 22.x line, or Node.js 24 or later.
Node.js 22.18 is the first 22.x release that can load `oxlint.config.ts`
without extra flags.

### Standalone Oxlint

Install the preset with Oxlint and `tsrs`, its type-aware backend.

```sh
npm install -D @cloudflare/oxlint-config oxlint@^1.97.0 tsrs@^7.1.0-rc.3
```

Create `oxlint.config.ts` in the project root:

```ts
import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: cloudflare.ignorePatterns,
});
```

Run `oxlint .` locally and in CI.

### Vite+

In a project that uses `vite-plus@1.7.0` or later, install the preset.
Vite+ supplies Oxlint and its type-aware backend.

```sh
vp add -D @cloudflare/oxlint-config
```

Import the Vite+ entry in the project's root `vite.config.ts`.

```ts
import cloudflare from '@cloudflare/oxlint-config/vite-plus';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  lint: {
    extends: [cloudflare],
    env: cloudflare.env,
    ignorePatterns: cloudflare.ignorePatterns,
  },
});
```

Run `vp lint` locally and in CI.

### Effect

Projects on [Effect](https://effect.website) 4.1 or later can extend
`@cloudflare/oxlint-config/effect`, or `@cloudflare/oxlint-config/vite-plus/effect`
with Vite+, instead of the default entry. It adds two plugins to the preset:

- `effecttsgo`: the 157 Effect language service rules from
  [@effect/tsgo](https://github.com/Effect-TS/tsgo). They use type information.
- `effect-quality`: 42 Effect rules that only read syntax.

Install the Effect packages next to the preset. The default entries don't load
them, so projects without Effect don't need them.

```sh
npm install -D @effect/tsgo@^0.78.0 oxlint-plugin-effect@^0.32.4 @enfect/oxlint@^0.10.1
```

```ts
import cloudflare from '@cloudflare/oxlint-config/effect';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: cloudflare.ignorePatterns,
});
```

`effecttsgo` is a native plugin that only the `effect-tsgo` wrapper loads, so
plain `oxlint` and `vp lint` fail on this entry with
`Unknown plugin: 'effecttsgo'`. Run every lint through the wrapper:

- Vite+: `effect-tsgo vp lint` (or `effect-tsgo vp check`).
- Standalone Oxlint: `effect-tsgo --tsrs-lint oxlint --type-aware`.

`@effect/tsgo` 0.78.0 supports Oxlint 1.96 and 1.97 and ships patched builds of
`tsrs` 7.1.0-beta.tsrs7, 7.1.0-rc.1, and 7.1.0-rc.3. With `--tsrs-lint`, it uses the
build for the installed `tsrs` and falls back to its newest one. Without
`--tsrs-lint`, `effect-tsgo oxlint` rejects other `tsrs` versions.

The entry turns on every `effecttsgo` rule as an error except
`missing-pipeable-signature`, which demands Effect-style data-last overloads on
every exported multi-argument function.

`effect-quality` holds the Effect rules from
[K-Mistele/anti-slop](https://github.com/K-Mistele/anti-slop), with its
settings. 19 rules are bundled with the preset under the MIT license in
[effect/LICENSE](effect/LICENSE), including rules from
[dmmulroy/anti-slop](https://github.com/dmmulroy/anti-slop):

- Errors: model failures as tagged errors and handle them by tag
  (`no-manual-effect-error-tag`, `no-manual-tag-comparison`,
  `no-manual-tagged-construction`, `no-manual-tagged-type`,
  `prefer-effect-match`, `prefer-tagged-error-handling`), keep the cause when
  mapping to a new error (`require-cause-when-narrowing`), and fail instead of
  throwing inside `Effect.gen` (`throw-in-effect-gen`).
- Services: build them with `make` and `layer` and read dependencies from the
  context (`require-service-make-layer`, `prefer-yield-service`,
  `no-service-parameters`, `no-service-constructor-imports`,
  `no-static-effect-service-forwarders`, `no-ordie-in-service-construction`,
  `no-reprovide-ambient-service`), and keep fakes out of `src/`
  (`no-test-code-in-src`).
- Operations: add a span to each service operation
  (`require-operation-span`), bound every retry (`no-unbounded-retry`), and
  stream large files instead of reading them whole (`stream-large-files`).

The other 23 rules are re-exported from two MIT-licensed packages, which build
their rules on Effect at runtime:

- [oxlint-plugin-effect](https://github.com/cevr/effect-oxlint), which needs
  Effect 4.1: `noAliasTestLayer`, `noDynamicImports`, `noEagerAcquire`,
  `noLocaleCompare`, `noManagedRuntimeInEffect`, `noPerCallCacheConstruction`,
  `noPointFreeLog`, `noRunCollectOnUnboundedStream`, `noSilentCatchAll`,
  `noUnboundedConcurrency`, `requireForceKillAfter`, and
  `requireSuppressionReason`. Its `noUnboundedRetry` is left out because
  `no-unbounded-retry` replaces it and also accepts Effect 4.1's
  `Schedule.upTo` bounds.
- [@enfect/oxlint](https://github.com/mpsuesser/enfect): `avoid-expect-in-if`,
  `avoid-mutable-state`, `avoid-option-getorthrow`,
  `effect-promise-vs-trypromise`, `effect-run-in-body`,
  `no-cause-in-http-response`, `no-effect-ignore-then-as`,
  `prefer-duration-constructors`, `prefer-option-over-null`,
  `prefer-redacted-config`, and `yield-in-for-loop`. Its `throw-in-effect-gen`
  is left out because the bundled `throw-in-effect-gen` replaces it and
  reports a `throw` only when the generator itself throws.

- Every `effect-quality` rule is an error.
- Test files (`*.test.*`, `*.spec.*`, `test/`, `tests/`, and `__tests__/`) turn
  off `throw-in-effect-gen`, `noUnboundedConcurrency`,
  `avoid-option-getorthrow`, `effect-promise-vs-trypromise`, and
  `effect-run-in-body`.
- `.cjs`, `.mjs`, and `*.config.js` files turn off `noDynamicImports`.
- `effect-quality/effect-run-in-body` allows `Effect.run*` only at entry
  points. Add a file override for yours, such as `src/main.ts`.

### Project settings

Both examples set `env` and `ignorePatterns` explicitly because Oxlint 1.94
reads them from the root lint config. To customize the preset, add `rules`
and `overrides` alongside `extends`. This standalone example allows non-null
assertions throughout the project and console calls in `scripts/`.

```ts
export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: cloudflare.ignorePatterns,
  rules: {
    'typescript/no-non-null-assertion': 'off',
  },
  overrides: [
    {
      files: ['scripts/**'],
      rules: { 'no-console': 'off' },
    },
  ],
});
```

The preset reports TypeScript compiler errors alongside lint findings. If a
project runs its compiler separately, it can set `options.typeCheck: false`
to keep that separate CI step. Type-aware lint rules still run.

## Migrating an existing project

1. Adopt the preset in one passing commit, with newly failing rules
   temporarily turned off.
2. For each rule, use one commit to enable it with fixes or explain why it
   stays off. Rules that don't fit the project can stay off.
3. Open one pull or merge request for the migration and squash it when
   merging.

The [migration skill](skills/migrate-oxlint-config/SKILL.md) gives coding
agents the full workflow. The npm package includes it at the same path.

## Rule behavior

- Enabled rules are errors. Oxlint's category defaults are off, so Oxlint
  upgrades can't enable rules through category membership.
- `eqeqeq` applies to `null` checks. Use `value === null || value === undefined`
  to check for both.
- `typescript/no-misused-promises` reports promise-returning callbacks where
  `void` is expected. React projects can set
  `checksVoidReturn: { attributes: false }` in a JSX file override and catch
  rejections in the handler.
- Returned promises must be awaited where it affects error handling, such as
  inside `try`. Elsewhere, `return await` is optional.
- Empty interfaces are errors, including interfaces that only extend another
  type.
- `@ts-ignore` is banned. `@ts-expect-error` needs a description.
- `eval`, including indirect calls, is an error. So is a module importing
  itself.
- TypeScript uses `typescript/only-throw-error` instead of `no-throw-literal`.
  JavaScript keeps `no-throw-literal` and turns off the five
  `typescript/no-unsafe-*` rules.
- TypeScript test files (`*.{test,spec,integration,e2e}.*` and `__tests__/`)
  turn off `only-throw-error`, `unbound-method`, `no-explicit-any`,
  `no-non-null-assertion`, `no-unsafe-argument`, `no-unsafe-assignment`, and
  `no-unsafe-member-access`.
- `no-console` applies everywhere, including the entry points that nkzw
  exempts. Add a file override where logging is expected.

## Development

Install [Vite+](https://viteplus.dev/guide/) and use Node.js 24 LTS (24.11+),
as CI does. Run `vp install`, `vp check`, and `vp test`. Use `vp pm pack` to
build a tarball for testing in a consumer project.

Open a pull request for changes. If you change a rule, include code that it
now reports or allows. Maintainers squash approved pull requests after CI
passes. Report vulnerabilities through the [security policy](SECURITY.md).

## Releases

1. Merge the version bump to `main`.
2. Create and push a signed `v<version>` tag on that commit.
3. Run **Publish to npm** from `main` while `main` still points at the tagged
   commit.

The workflow checks that GitHub verified the tag and that it points at the
commit being published. It then runs `vp check` and `vp test`, and publishes
with provenance through npm Trusted Publishing.
