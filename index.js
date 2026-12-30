// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0

import nkzw from '@nkzw/oxlint-config';

const typeScriptFiles = ['**/*.{ts,tsx,mts,cts}'];
const typeScriptTests = [
  '**/*.{test,spec,integration,e2e}.{ts,tsx,mts,cts}',
  '**/__tests__/**/*.{ts,tsx,mts,cts}',
];

/** @satisfies {import('oxlint').OxlintConfig} */
const config = {
  ...nkzw,
  ignorePatterns: ['**/node_modules/**'],
  overrides: [
    ...(nkzw.overrides ?? []),
    {
      files: typeScriptFiles,
      rules: {
        'no-throw-literal': 'off',
        'typescript/only-throw-error': 'error',
      },
    },
    {
      files: typeScriptTests,
      rules: {
        'typescript/no-explicit-any': 'off',
        'typescript/no-non-null-assertion': 'off',
        'typescript/no-unsafe-argument': 'off',
        'typescript/no-unsafe-assignment': 'off',
        'typescript/no-unsafe-member-access': 'off',
        'typescript/only-throw-error': 'off',
        'typescript/unbound-method': 'off',
      },
    },
    {
      files: ['**/*.{js,jsx,mjs,cjs}'],
      rules: {
        'typescript/no-unsafe-argument': 'off',
        'typescript/no-unsafe-assignment': 'off',
        'typescript/no-unsafe-call': 'off',
        'typescript/no-unsafe-member-access': 'off',
        'typescript/no-unsafe-return': 'off',
      },
    },
  ],
  rules: {
    ...nkzw.rules,

    '@typescript-eslint/no-import-type-side-effects': 'off',
    eqeqeq: 'error',
    'import/no-duplicates': ['error', { considerQueryString: true }],
    'import/no-self-import': 'error',
    'no-console': 'off',
    'no-eval': 'error',
    'promise/no-new-statics': 'error',
    'quality/no-chained-type-assertions': 'off',
    'quality/no-known-value-widening': 'off',
    'quality/no-object-parameters': 'off',
    'quality/no-widen-then-assert': 'off',
    'typescript/no-useless-empty-export': 'error',
    'typescript/unbound-method': 'error',
    'unicorn/prefer-top-level-await': 'off',

    // Keep types out of runtime imports.
    'import/consistent-type-specifier-style': ['error', 'prefer-top-level'],
    'typescript/consistent-type-imports': 'error',

    // Require narrowing before values cross a typed boundary.
    'typescript/no-confusing-non-null-assertion': 'error',
    'typescript/no-non-null-assertion': 'error',
    'typescript/no-unnecessary-type-assertion': 'error',
    'typescript/no-unsafe-argument': 'error',
    'typescript/no-unsafe-assignment': 'error',
    'typescript/no-unsafe-call': 'error',
    'typescript/no-unsafe-member-access': 'error',
    'typescript/no-unsafe-return': 'error',
    'typescript/no-unsafe-type-assertion': 'error',
    'typescript/switch-exhaustiveness-check': [
      'error',
      {
        allowDefaultCaseForExhaustiveSwitch: true,
        considerDefaultExhaustiveForUnions: true,
      },
    ],

    // Catch errors that can otherwise be swallowed or left unhandled.
    '@typescript-eslint/no-misused-promises': 'error',
    'no-promise-executor-return': 'error',
    'typescript/no-floating-promises': 'error',
    'typescript/use-unknown-in-catch-callback-variable': 'error',
    'unicorn/prefer-set-has': 'error',
  },
};

export default config;
