// Adapted from https://github.com/K-Mistele/anti-slop/tree/82550e3682368fc31b4490c3891f6c6c8e07436c/src/effect
// and src/rules/no-reprovide-ambient-service.ts.
// no-manual-effect-error-tag, no-manual-tag-comparison, no-manual-tagged-construction,
// no-service-constructor-imports, and prefer-effect-match come from https://github.com/dmmulroy/anti-slop.
// The camelCase rules are re-exported from oxlint-plugin-effect (https://github.com/cevr/effect-oxlint, MIT)
// and the remaining kebab-case rules from @enfect/oxlint (https://github.com/mpsuesser/enfect, MIT).
// Both build their rules on Effect at runtime, so they are imported rather than copied.
import enfect from '@enfect/oxlint';
import cevr from 'oxlint-plugin-effect/plugin';
import { noManualEffectErrorTagRule } from './rules/no-manual-effect-error-tag.js';
import { noManualTagComparisonRule } from './rules/no-manual-tag-comparison.js';
import { noManualTaggedConstructionRule } from './rules/no-manual-tagged-construction.js';
import { noManualTaggedTypeRule } from './rules/no-manual-tagged-type.js';
import { noOrDieInServiceConstructionRule } from './rules/no-ordie-in-service-construction.js';
import { noReprovideAmbientServiceRule } from './rules/no-reprovide-ambient-service.js';
import { noServiceConstructorImportsRule } from './rules/no-service-constructor-imports.js';
import { noServiceParametersRule } from './rules/no-service-parameters.js';
import { noStaticEffectServiceForwardersRule } from './rules/no-static-effect-service-forwarders.js';
import { noTestCodeInSrcRule } from './rules/no-test-code-in-src.js';
import { noUnboundedRetryRule } from './rules/no-unbounded-retry.js';
import { preferEffectMatchRule } from './rules/prefer-effect-match.js';
import { preferTaggedErrorHandlingRule } from './rules/prefer-tagged-error-handling.js';
import { preferYieldServiceRule } from './rules/prefer-yield-service.js';
import { requireCauseWhenNarrowingRule } from './rules/require-cause-when-narrowing.js';
import { requireOperationSpanRule } from './rules/require-operation-span.js';
import { requireServiceMakeLayerRule } from './rules/require-service-make-layer.js';
import { streamLargeFilesRule } from './rules/stream-large-files.js';
import { throwInEffectGenRule } from './rules/throw-in-effect-gen.js';

const cevrRules = [
  'noAliasTestLayer',
  'noDynamicImports',
  'noEagerAcquire',
  'noLocaleCompare',
  'noManagedRuntimeInEffect',
  'noPerCallCacheConstruction',
  'noPointFreeLog',
  'noRunCollectOnUnboundedStream',
  'noSilentCatchAll',
  'noUnboundedConcurrency',
  'requireForceKillAfter',
  'requireSuppressionReason',
];

const enfectRules = [
  'avoid-expect-in-if',
  'avoid-mutable-state',
  'avoid-option-getorthrow',
  'effect-promise-vs-trypromise',
  'effect-run-in-body',
  'no-cause-in-http-response',
  'no-effect-ignore-then-as',
  'prefer-duration-constructors',
  'prefer-option-over-null',
  'prefer-redacted-config',
  'yield-in-for-loop',
];

const pick = (plugin, names) =>
  Object.fromEntries(
    names.map((name) => {
      const rule = plugin.rules[name];
      if (!rule) {
        throw new Error(`${plugin.meta.name} no longer exports the rule "${name}".`);
      }
      return [name, rule];
    }),
  );

export default {
  meta: { name: 'effect-quality' },
  rules: {
    'no-manual-effect-error-tag': noManualEffectErrorTagRule,
    'no-manual-tag-comparison': noManualTagComparisonRule,
    'no-manual-tagged-construction': noManualTaggedConstructionRule,
    'no-manual-tagged-type': noManualTaggedTypeRule,
    'no-ordie-in-service-construction': noOrDieInServiceConstructionRule,
    'no-reprovide-ambient-service': noReprovideAmbientServiceRule,
    'no-service-constructor-imports': noServiceConstructorImportsRule,
    'no-service-parameters': noServiceParametersRule,
    'no-static-effect-service-forwarders': noStaticEffectServiceForwardersRule,
    'no-test-code-in-src': noTestCodeInSrcRule,
    'no-unbounded-retry': noUnboundedRetryRule,
    'prefer-effect-match': preferEffectMatchRule,
    'prefer-tagged-error-handling': preferTaggedErrorHandlingRule,
    'prefer-yield-service': preferYieldServiceRule,
    'require-cause-when-narrowing': requireCauseWhenNarrowingRule,
    'require-operation-span': requireOperationSpanRule,
    'require-service-make-layer': requireServiceMakeLayerRule,
    'stream-large-files': streamLargeFilesRule,
    'throw-in-effect-gen': throwInEffectGenRule,
    ...pick(cevr, cevrRules),
    ...pick(enfect, enfectRules),
  },
};
