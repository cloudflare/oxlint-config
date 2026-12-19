// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vite-plus/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const oxlint = fileURLToPath(new URL('bin/oxlint', import.meta.resolve('oxlint/package.json')));
const effectTsgo = fileURLToPath(
  new URL('dist/effect-tsgo.cjs', import.meta.resolve('@effect/tsgo/package.json')),
);

test(
  'every Effect rule runs through effect-tsgo',
  { timeout: 60_000 },
  async ({ onTestFinished }) => {
    const project = await mkdtemp(join(root, '.consumer-'));
    onTestFinished(() => rm(project, { force: true, recursive: true }));
    await Promise.all(
      ['cevr', 'effecttsgo', 'enfect', 'overrides', 'src'].map((dir) =>
        mkdir(join(project, dir), { recursive: true }),
      ),
    );

    const imports = `import { Context, Effect, Layer, Predicate, Schedule, Stream } from 'effect';\n`;
    const throwInGenerator = `${imports}
    export const program = Effect.gen(function* () {
      throw new Error('boom');
    });
  `;
    const fixtures = {
      'cevr/noAliasTestLayer.ts': `${imports}
      export class Users extends Context.Service<Users, UsersShape>()('app/Users', {
        make: Effect.succeed({}),
      }) {
        static readonly layer = Layer.effect(this, this.make);
        static readonly layerTest = Users.layer;
      }
    `,
      'cevr/noDynamicImports.ts': 'export const modules = names.map((name) => import(name));',
      'cevr/noEagerAcquire.ts': `${imports}
      const handle = openFile(path);
      export const resource = Effect.acquireRelease(Effect.succeed(handle), () =>
        Effect.sync(() => handle.close()),
      );
    `,
      'cevr/noLocaleCompare.ts': 'export const sorted = names.sort((a, b) => a.localeCompare(b));',
      'cevr/noManagedRuntimeInEffect.ts': `${imports}
      import { ManagedRuntime } from 'effect';
      export const program = Effect.gen(function* () {
        const runtime = ManagedRuntime.make(AppLayer);
        return runtime;
      });
    `,
      'cevr/noPerCallCacheConstruction.ts': `${imports}
      import { Cache } from 'effect';
      export const lookup = Effect.fn('lookup')(function* (key: string) {
        const cache = yield* Cache.make({ capacity: 10, lookup: load });
        return yield* Cache.get(cache, key);
      });
    `,
      'cevr/noPointFreeLog.ts': `${imports}
      import { Console } from 'effect';
      export const print = (items: string[]) => items.forEach(Console.log);
    `,
      'cevr/noRunCollectOnUnboundedStream.ts': `${imports}
      export const all = Stream.runCollect(Stream.fromQueue(queue));
    `,
      'cevr/noSilentCatchAll.ts': `${imports}
      export const quiet = task.pipe(Effect.catch(() => Effect.void));
    `,
      'cevr/noUnboundedConcurrency.ts': `${imports}
      export const all = Effect.forEach(items, process, { concurrency: 'unbounded' });
    `,
      'cevr/requireForceKillAfter.ts': `
      import { ChildProcess } from 'effect/process';
      export const command = ChildProcess.make('ls', ['-la']);
    `,
      'cevr/requireSuppressionReason.ts': '// oxlint-disable-next-line\nexport const value = 1;',
      'effecttsgo/floating-effect.ts': `${imports}
      export const program = Effect.gen(function* () {
        Effect.log('not yielded');
        return yield* Effect.succeed(1);
      });
    `,
      'enfect/avoid-expect-in-if.test.ts': `
      if (result) {
        expect(result).toBe(1);
      }
    `,
      'enfect/avoid-mutable-state.ts': `${imports}
      export const UsersLive = Layer.effect(
        Users,
        Effect.gen(function* () {
          let count = 0;
          return { next: () => Effect.sync(() => ++count) };
        }),
      );
    `,
      'enfect/avoid-option-getorthrow.ts': `
      import { Option } from 'effect';
      export const value = Option.getOrThrow(maybe);
    `,
      'enfect/effect-promise-vs-trypromise.ts': `${imports}
      export const response = Effect.promise(() => fetch(url));
    `,
      'enfect/effect-run-in-body.ts': `${imports}
      export const result = Effect.runPromise(program);
    `,
      'enfect/no-cause-in-http-response.ts': `${imports}
      import { Cause } from 'effect';
      import { HttpServerResponse } from 'effect/unstable/http';
      export const handled = task.pipe(
        Effect.catchCause((cause) => Effect.succeed(HttpServerResponse.text(Cause.pretty(cause)))),
      );
    `,
      'enfect/no-effect-ignore-then-as.ts': `${imports}
      export const done = task.pipe(Effect.ignore, Effect.as(1));
    `,
      'enfect/prefer-duration-constructors.ts': `${imports}
      export const wait = Effect.sleep(1000);
    `,
      'enfect/prefer-option-over-null.ts': 'export type Found = string | null;',
      'enfect/prefer-redacted-config.ts': `
      import { Config } from 'effect';
      export const apiKey = Config.String('API_KEY');
    `,
      'enfect/yield-in-for-loop.ts': `${imports}
      export const run = Effect.gen(function* () {
        for (const item of items) {
          yield* process(item);
        }
      });
    `,
      'no-manual-effect-error-tag.ts': `${imports}
      export const handled = Effect.catchAll(function (error) {
        return error.reason._tag === 'Timeout' ? retry : fail;
      });
    `,
      'no-manual-tag-comparison.ts': `export const ready = (value) => value._tag === 'Ready';`,
      'no-manual-tagged-construction.ts': `export const value = { _tag: 'Ready', payload: 1 };`,
      'no-manual-tagged-type.ts': `export type Value = { readonly _tag: 'Ready'; readonly payload: string };`,
      'no-ordie-in-service-construction.ts': `${imports}
      export class Client extends Context.Service<Client, ClientShape>()('@app/Client', {
        make: Effect.gen(function* () {
          const token = yield* loadToken.pipe(Effect.orDie);
          return { token };
        }),
      }) {
        static readonly layer = Layer.effect(this, this.make);
      }
    `,
      'no-reprovide-ambient-service.ts': `${imports}
      export const operation = Effect.gen(function* () {
        const store = yield* Store;
        return yield* request.pipe(Effect.provideService(Store, store));
      });
    `,
      'no-service-parameters.ts': `${imports}
      export const operation = (input: string, layer: Layer.Layer<Store>) =>
        Effect.succeed(input).pipe(Effect.provide(layer));
    `,
      'no-static-effect-service-forwarders.ts': `${imports}
      export class Users extends Context.Service<Users, UsersShape>()('app/Users') {
        static readonly find = (id: string) => Effect.flatMap(Users, (users) => users.find(id));
      }
    `,
      'no-unbounded-retry.ts': `${imports}
      export const changes = feed.pipe(Stream.retry(Schedule.spaced('5 seconds')));
    `,
      'nullish.ts': 'export const missing = (value: string | null) => value == null;',
      'overrides/dynamic-import.mjs': 'export const modules = names.map((name) => import(name));',
      'overrides/run.test.ts': `${imports}
      import { Option } from 'effect';
      export const program = Effect.gen(function* () {
        throw new Error('boom');
      });
      Effect.runPromise(Effect.promise(() => fetch(url)));
      Effect.forEach(items, process, { concurrency: 'unbounded' });
      Option.getOrThrow(maybe);
    `,
      'oxlint.config.ts': `
      import cloudflare from '@cloudflare/oxlint-config/effect';
      import { defineConfig } from 'oxlint';

      export default defineConfig({
        env: cloudflare.env,
        extends: [cloudflare],
        ignorePatterns: cloudflare.ignorePatterns,
      });
    `,
      'prefer-effect-match.ts': `export const pick = (kind: string) => (kind === 'a' ? 1 : kind === 'b' ? 2 : 3);`,
      'prefer-tagged-error-handling.ts': `${imports}
      export const handled = Effect.catchIf(
        (error) => Predicate.isTagged(error, 'NotFound'),
        () => recover,
      );
    `,
      'prefer-yield-service.ts': `${imports}
      export const make = Effect.gen(function* () {
        const services = yield* Effect.context<Store | Crypto>();
        return { process: Effect.provide(process, services) };
      });
    `,
      'require-cause-when-narrowing.ts': `${imports}
      export const parsed = decode(text).pipe(
        Effect.mapError(() => BadRequest.make({ reason: 'Invalid JSON' })),
      );
    `,
      'require-operation-span.ts': `${imports}
      export class Widgets extends Context.Service<Widgets, WidgetsShape>()('@app/Widgets', {
        make: Effect.gen(function* () {
          const store = yield* Store;
          return {
            find: (id: string) =>
              Effect.gen(function* () {
                return yield* store.find(id);
              }),
          };
        }),
      }) {
        static readonly layer = Layer.effect(this, this.make);
      }
    `,
      'require-service-make-layer.ts': `${imports}
      export class SkillsRoot extends Context.Service<SkillsRoot, string>()('@app/SkillsRoot', {
        make: Effect.succeed(''),
      }) {}
    `,
      'src/runtime.ts': `import { makeIssueService } from './issue-service.ts';`,
      'src/widgets.test.ts': `it('works', () => {});`,
      'stream-large-files.ts':
        'export const read = (fs, logPath: string) => fs.readFileString(logPath);',
      'throw-in-effect-gen.ts': throwInGenerator,
      'tsconfig.json': JSON.stringify({
        compilerOptions: { module: 'nodenext', noEmit: true, strict: true, types: [] },
        include: ['**/*.ts'],
      }),
      'vite.config.ts': `
      import cloudflare from '@cloudflare/oxlint-config/vite-plus/effect';
      import { defineConfig } from 'vite-plus';

      export default defineConfig({
        lint: {
          env: cloudflare.env,
          extends: [cloudflare],
          ignorePatterns: cloudflare.ignorePatterns,
        },
      });
    `,
    };
    await Promise.all(
      Object.entries(fixtures).map(([name, source]) => writeFile(join(project, name), source)),
    );

    const sourceFiles = Object.keys(fixtures).filter(
      (name) => !['oxlint.config.ts', 'tsconfig.json', 'vite.config.ts'].includes(name),
    );
    const options = {
      cwd: project,
      encoding: 'utf8',
      env: { ...process.env, VP_VERSION: undefined },
    };
    const lint = (args) => {
      const result = spawnSync(
        process.execPath,
        [effectTsgo, ...args, '--format=json', '--no-ignore', ...sourceFiles],
        options,
      );
      expect(result.error).toBeUndefined();
      expect(result.status, result.stderr || result.stdout).toBe(1);
      expect(result.stdout, result.stderr || result.stdout).toMatch(/^\s*\{/);
      const { diagnostics } = JSON.parse(result.stdout);
      return diagnostics
        .filter(
          ({ code = '', filename }) =>
            code.startsWith('effect-quality(') ||
            code === 'eslint(eqeqeq)' ||
            (code.startsWith('effecttsgo(') && filename.startsWith('effecttsgo/')),
        )
        .map(({ code, filename, severity }) => [filename, code, severity].join(' '))
        .sort();
    };

    const findings = lint(['--tsrs-lint', 'oxlint', '-c', 'oxlint.config.ts', '--type-aware']);
    expect(lint(['vp', 'lint'])).toEqual(findings);
    expect(findings).toEqual([
      'cevr/noAliasTestLayer.ts effect-quality(noAliasTestLayer) error',
      'cevr/noDynamicImports.ts effect-quality(noDynamicImports) error',
      'cevr/noEagerAcquire.ts effect-quality(noEagerAcquire) error',
      'cevr/noLocaleCompare.ts effect-quality(noLocaleCompare) error',
      'cevr/noManagedRuntimeInEffect.ts effect-quality(noManagedRuntimeInEffect) error',
      'cevr/noPerCallCacheConstruction.ts effect-quality(noPerCallCacheConstruction) error',
      'cevr/noPointFreeLog.ts effect-quality(noPointFreeLog) error',
      'cevr/noRunCollectOnUnboundedStream.ts effect-quality(noRunCollectOnUnboundedStream) error',
      'cevr/noSilentCatchAll.ts effect-quality(noSilentCatchAll) error',
      'cevr/noUnboundedConcurrency.ts effect-quality(noUnboundedConcurrency) error',
      'cevr/requireForceKillAfter.ts effect-quality(requireForceKillAfter) error',
      'cevr/requireSuppressionReason.ts effect-quality(requireSuppressionReason) error',
      'cevr/requireSuppressionReason.ts effect-quality(requireSuppressionReason) error',
      'effecttsgo/floating-effect.ts effecttsgo(floating-effect) error',
      'enfect/avoid-expect-in-if.test.ts effect-quality(avoid-expect-in-if) error',
      'enfect/avoid-mutable-state.ts effect-quality(avoid-mutable-state) error',
      'enfect/avoid-mutable-state.ts effect-quality(require-service-make-layer) error',
      'enfect/avoid-option-getorthrow.ts effect-quality(avoid-option-getorthrow) error',
      'enfect/effect-promise-vs-trypromise.ts effect-quality(effect-promise-vs-trypromise) error',
      'enfect/effect-run-in-body.ts effect-quality(effect-run-in-body) error',
      'enfect/no-cause-in-http-response.ts effect-quality(no-cause-in-http-response) error',
      'enfect/no-effect-ignore-then-as.ts effect-quality(no-effect-ignore-then-as) error',
      'enfect/prefer-duration-constructors.ts effect-quality(prefer-duration-constructors) error',
      'enfect/prefer-option-over-null.ts effect-quality(prefer-option-over-null) error',
      'enfect/prefer-redacted-config.ts effect-quality(prefer-redacted-config) error',
      'enfect/yield-in-for-loop.ts effect-quality(yield-in-for-loop) error',
      'no-manual-effect-error-tag.ts effect-quality(no-manual-effect-error-tag) error',
      'no-manual-tag-comparison.ts effect-quality(no-manual-tag-comparison) error',
      'no-manual-tagged-construction.ts effect-quality(no-manual-tagged-construction) error',
      'no-manual-tagged-type.ts effect-quality(no-manual-tagged-type) error',
      'no-ordie-in-service-construction.ts effect-quality(no-ordie-in-service-construction) error',
      'no-reprovide-ambient-service.ts effect-quality(no-reprovide-ambient-service) error',
      'no-service-parameters.ts effect-quality(no-service-parameters) error',
      'no-static-effect-service-forwarders.ts effect-quality(no-static-effect-service-forwarders) error',
      'no-unbounded-retry.ts effect-quality(no-unbounded-retry) error',
      'nullish.ts effect-quality(prefer-option-over-null) error',
      'nullish.ts eslint(eqeqeq) error',
      'prefer-effect-match.ts effect-quality(prefer-effect-match) error',
      'prefer-tagged-error-handling.ts effect-quality(prefer-tagged-error-handling) error',
      'prefer-yield-service.ts effect-quality(prefer-yield-service) error',
      'require-cause-when-narrowing.ts effect-quality(require-cause-when-narrowing) error',
      'require-operation-span.ts effect-quality(require-operation-span) error',
      'require-service-make-layer.ts effect-quality(require-service-make-layer) error',
      'src/runtime.ts effect-quality(no-service-constructor-imports) error',
      'src/widgets.test.ts effect-quality(no-test-code-in-src) error',
      'stream-large-files.ts effect-quality(stream-large-files) error',
      'throw-in-effect-gen.ts effect-quality(throw-in-effect-gen) error',
    ]);

    // Oxlint without the effect-tsgo wrapper doesn't know the effecttsgo plugin.
    const plain = spawnSync(process.execPath, [oxlint, 'effecttsgo/floating-effect.ts'], options);
    expect(plain.status).not.toBe(0);
    expect(plain.stdout + plain.stderr).toContain("Unknown plugin: 'effecttsgo'");
  },
);
