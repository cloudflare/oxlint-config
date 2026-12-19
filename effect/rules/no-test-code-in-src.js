const defaultSourceDirectories = ['src'];
const defaultTestDirectories = ['test', 'tests', '__tests__'];
const defaultTestNamePatterns = [
  '^layer(?:Test|Fake|Mock|Stub)',
  '(?:Test|Fake|Mock|Stub)Layer$',
  '^(?:Fake|Mock|Stub)[A-Z]',
  '[a-z0-9](?:Fake|Mock|Stub)$',
  '^(?:make|create)(?:Test|Fake|Mock|Stub)[A-Z]',
];
const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;

function stringList(option, key, fallback) {
  if (typeof option !== 'object' || option === null || !(key in option)) {
    return fallback;
  }
  const value = Object.entries(option).find(([name]) => name === key)?.[1];
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : fallback;
}

function readOptions(option) {
  return {
    sourceDirectories: new Set(stringList(option, 'sourceDirectories', defaultSourceDirectories)),
    testDirectories: new Set(stringList(option, 'testDirectories', defaultTestDirectories)),
    testNamePatterns: stringList(option, 'testNamePatterns', defaultTestNamePatterns).map(
      (pattern) => new RegExp(pattern, 'u'),
    ),
  };
}

function exportedName(node) {
  return node.type === 'Literal' ? node.value : node.name;
}

/** The names a local export declaration binds. */
function declaredNames(declaration) {
  if (declaration.type === 'VariableDeclaration') {
    return declaration.declarations.flatMap((declarator) =>
      declarator.id.type === 'Identifier' ? [declarator.id] : [],
    );
  }
  if (
    (declaration.type === 'FunctionDeclaration' ||
      declaration.type === 'ClassDeclaration' ||
      declaration.type === 'TSTypeAliasDeclaration' ||
      declaration.type === 'TSInterfaceDeclaration' ||
      declaration.type === 'TSEnumDeclaration') &&
    declaration.id !== null
  ) {
    return [declaration.id];
  }
  return [];
}

const staticKeyName = (key) =>
  key.type === 'Identifier' || key.type === 'PrivateIdentifier' ? key.name : null;

/** Keep test files, test-only exports, and test imports out of production source directories. */
export const noTestCodeInSrcRule = {
  create(context) {
    const options = readOptions(context.options?.[0]);
    const segments = context.filename.replaceAll('\\', '/').split('/');
    const sourceIndex = segments.findIndex((segment) => options.sourceDirectories.has(segment));
    if (sourceIndex < 0) {
      return {};
    }
    const sourceDirectory = segments[sourceIndex] ?? 'src';

    const isTestName = (name) => options.testNamePatterns.some((pattern) => pattern.test(name));
    const reportName = (node, name) => {
      if (isTestName(name)) {
        context.report({ data: { name }, messageId: 'testExport', node });
      }
    };
    const checkSource = (source) => {
      if (source?.type !== 'Literal' || typeof source.value !== 'string') {
        return;
      }
      const path = source.value;
      if (!(path.startsWith('./') || path.startsWith('../'))) {
        return;
      }
      if (!path.split('/').some((segment) => options.testDirectories.has(segment))) {
        return;
      }
      context.report({ data: { source: path }, messageId: 'testImport', node: source });
    };

    return {
      ExportAllDeclaration(node) {
        checkSource(node.source);
      },
      ExportNamedDeclaration(node) {
        checkSource(node.source);
        if (node.declaration !== null) {
          for (const identifier of declaredNames(node.declaration)) {
            reportName(identifier, identifier.name);
          }
        }
        for (const specifier of node.specifiers) {
          reportName(specifier, exportedName(specifier.exported));
        }
      },
      ImportDeclaration(node) {
        checkSource(node.source);
      },
      ImportExpression(node) {
        checkSource(node.source);
      },
      MethodDefinition(node) {
        const name = node.static && !node.computed ? staticKeyName(node.key) : null;
        if (name !== null) {
          reportName(node.key, name);
        }
      },
      Program(node) {
        const inTestDirectory = segments
          .slice(sourceIndex + 1, -1)
          .some((segment) => options.testDirectories.has(segment));
        if (TEST_FILE.test(context.filename) || inTestDirectory) {
          context.report({
            data: { directory: sourceDirectory },
            messageId: 'testFileInSource',
            node,
          });
        }
      },
      PropertyDefinition(node) {
        const name = node.static && !node.computed ? staticKeyName(node.key) : null;
        if (name !== null) {
          reportName(node.key, name);
        }
      },
    };
  },
  meta: {
    defaultOptions: [
      {
        sourceDirectories: defaultSourceDirectories,
        testDirectories: defaultTestDirectories,
        testNamePatterns: defaultTestNamePatterns,
      },
    ],
    docs: {
      description:
        'Disallow test files, imports from test directories, and test-named exports such as `layerTest` inside production source directories.',
    },
    messages: {
      testExport:
        "`{{name}}` is test code in production source. Move it to the package's test/ directory (shared helpers in test/support/) and build test layers there from the production class, e.g. `Service.layer.pipe(Layer.provide(Layer.succeed(Dep, Dep.of({ ... }))))`.",
      testFileInSource:
        "This test file lives in production source (`{{directory}}/`). Move it to the package's test/ directory, with shared helpers in test/support/.",
      testImport:
        'Production source imports `{{source}}` from a test directory. Production modules never depend on test code: move what it needs into source, or move this module to test/.',
    },
    schema: [
      {
        additionalProperties: false,
        properties: {
          sourceDirectories: {
            items: { minLength: 1, type: 'string' },
            type: 'array',
            uniqueItems: true,
          },
          testDirectories: {
            items: { minLength: 1, type: 'string' },
            type: 'array',
            uniqueItems: true,
          },
          testNamePatterns: {
            items: { minLength: 1, type: 'string' },
            type: 'array',
            uniqueItems: true,
          },
        },
        type: 'object',
      },
    ],
    type: 'problem',
  },
};
