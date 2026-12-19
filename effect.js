// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import { presets } from '@effect/tsgo/oxlint-presets';
import base from './index.js';

const effectTsgoRules = Object.values(presets).flatMap((preset) => Object.keys(preset.rules ?? {}));

/** @satisfies {import('oxlint').OxlintConfig} */
const config = {
  ...base,
  jsPlugins: [
    ...(base.jsPlugins ?? []),
    {
      name: 'effect-quality',
      specifier: import.meta.resolve('./effect/index.js'),
    },
  ],
  overrides: [
    ...(base.overrides ?? []),
    {
      files: ['**/*.test.*', '**/*.spec.*', '**/test/**', '**/tests/**', '**/__tests__/**'],
      rules: {
        // Tests run Effects, throw inside generators, and fan out fixtures on purpose.
        'effect-quality/avoid-option-getorthrow': 'off',
        'effect-quality/effect-promise-vs-trypromise': 'off',
        'effect-quality/effect-run-in-body': 'off',
        'effect-quality/noUnboundedConcurrency': 'off',
        'effect-quality/throw-in-effect-gen': 'off',
      },
    },
    {
      // CommonJS files and JS tool configs can only load modules with require().
      files: ['**/*.cjs', '**/*.mjs', '**/*.config.js'],
      rules: { 'effect-quality/noDynamicImports': 'off' },
    },
  ],
  // `effecttsgo` is a native plugin that only the Oxlint binding patched by `effect-tsgo` knows.
  plugins: [...(base.plugins ?? []), 'effecttsgo'],
  rules: {
    ...base.rules,

    // The Effect language service rules from @effect/tsgo. They are type-aware.
    ...Object.fromEntries(effectTsgoRules.map((rule) => [rule, 'error'])),
    // Demands Effect-style data-last overloads on every exported multi-argument function.
    'effecttsgo/missing-pipeable-signature': 'off',

    // Model failures as tagged errors and handle them by tag.
    'effect-quality/no-manual-effect-error-tag': 'error',
    'effect-quality/no-manual-tag-comparison': 'error',
    'effect-quality/no-manual-tagged-construction': 'error',
    'effect-quality/no-manual-tagged-type': 'error',
    'effect-quality/prefer-effect-match': 'error',
    'effect-quality/prefer-tagged-error-handling': 'error',
    'effect-quality/require-cause-when-narrowing': 'error',
    'effect-quality/throw-in-effect-gen': 'error',

    // Build services with `make` and `layer`, and read dependencies from the context.
    'effect-quality/no-ordie-in-service-construction': 'error',
    'effect-quality/no-reprovide-ambient-service': 'error',
    'effect-quality/no-service-constructor-imports': 'error',
    'effect-quality/no-service-parameters': 'error',
    'effect-quality/no-static-effect-service-forwarders': 'error',
    'effect-quality/no-test-code-in-src': 'error',
    'effect-quality/prefer-yield-service': 'error',
    'effect-quality/require-service-make-layer': 'error',

    // Keep operations observable and bounded.
    'effect-quality/no-unbounded-retry': 'error',
    'effect-quality/require-operation-span': 'error',
    'effect-quality/stream-large-files': 'error',

    // From cevr/effect-oxlint. Its noUnboundedRetry rejects `Schedule.upTo` bounds, so
    // effect-quality/no-unbounded-retry replaces it.
    'effect-quality/noAliasTestLayer': 'error',
    'effect-quality/noDynamicImports': 'error',
    'effect-quality/noEagerAcquire': 'error',
    'effect-quality/noLocaleCompare': 'error',
    'effect-quality/noManagedRuntimeInEffect': 'error',
    'effect-quality/noPerCallCacheConstruction': 'error',
    'effect-quality/noPointFreeLog': 'error',
    'effect-quality/noRunCollectOnUnboundedStream': 'error',
    'effect-quality/noSilentCatchAll': 'error',
    'effect-quality/noUnboundedConcurrency': 'error',
    'effect-quality/requireForceKillAfter': 'error',
    'effect-quality/requireSuppressionReason': 'error',

    // From mpsuesser/enfect. Its throw-in-effect-gen also reports throws in nested callbacks, so
    // effect-quality/throw-in-effect-gen replaces it.
    'effect-quality/avoid-expect-in-if': 'error',
    'effect-quality/avoid-mutable-state': 'error',
    'effect-quality/avoid-option-getorthrow': 'error',
    'effect-quality/effect-promise-vs-trypromise': 'error',
    'effect-quality/effect-run-in-body': 'error',
    'effect-quality/no-cause-in-http-response': 'error',
    'effect-quality/no-effect-ignore-then-as': 'error',
    'effect-quality/prefer-duration-constructors': 'error',
    'effect-quality/prefer-option-over-null': 'error',
    'effect-quality/prefer-redacted-config': 'error',
    'effect-quality/yield-in-for-loop': 'error',
  },
};

export default config;
