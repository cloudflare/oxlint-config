/** Resolve an identifier node to its binding by walking lexical scopes upward. */
export function resolveIdentifier(sourceCode, identifier) {
  let scope = sourceCode.getScope(identifier);
  while (scope !== null) {
    const variable = scope.set.get(identifier.name);
    if (variable !== undefined) {
      return variable;
    }
    scope = scope.upper;
  }
  return null;
}

/** Effect modules whose members the Effect rules recognize. */

const effectModules = new Set([
  'Context',
  'Effect',
  'HttpClient',
  'Layer',
  'ManagedRuntime',
  'Schedule',
  'Stream',
]);

/** Barrels that re-export Effect modules as named exports. */
const moduleBarrels = new Set(['effect', 'effect/http']);

/** The module a namespace import of `source` binds: `effect/Schedule` or `effect/http/HttpClient`. */
function namespaceModule(source) {
  if (source.startsWith('effect/http/')) {
    return source.slice('effect/http/'.length);
  }
  return source.startsWith('effect/') ? source.slice('effect/'.length) : '';
}

/** Local names bound to each Effect module by the file's imports. */

const isEffectModule = (name) => effectModules.has(name);

const importedName = (specifier) =>
  specifier.imported.type === 'Identifier' ? specifier.imported.name : specifier.imported.value;

/**
 * Collect `import { Effect } from "effect"`, `import { HttpClient } from "effect/http"`,
 * `import * as Effect from "effect/Effect"`, and `import * as HttpClient from "effect/http/HttpClient"` bindings.
 */
export function collectEffectModuleNames(program) {
  const names = new Map();
  const add = (module, local) => {
    const existing = names.get(module) ?? new Set();
    existing.add(local);
    names.set(module, existing);
  };

  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration') {
      continue;
    }
    const source = statement.source.value;
    if (moduleBarrels.has(source)) {
      for (const specifier of statement.specifiers) {
        if (specifier.type !== 'ImportSpecifier') {
          continue;
        }
        const name = importedName(specifier);
        if (isEffectModule(name)) {
          add(name, specifier.local.name);
        }
      }
      continue;
    }
    const module = namespaceModule(source);
    if (!isEffectModule(module)) {
      continue;
    }
    for (const specifier of statement.specifiers) {
      if (
        specifier.type === 'ImportNamespaceSpecifier' ||
        specifier.type === 'ImportDefaultSpecifier'
      ) {
        add(module, specifier.local.name);
      }
    }
  }

  return names;
}

/** Strip parentheses, type assertions and instantiation expressions from an expression. */
export function unwrapExpression(expression) {
  let current = expression;
  while (
    current.type === 'ParenthesizedExpression' ||
    current.type === 'TSAsExpression' ||
    current.type === 'TSSatisfiesExpression' ||
    current.type === 'TSTypeAssertion' ||
    current.type === 'TSNonNullExpression' ||
    current.type === 'TSInstantiationExpression'
  ) {
    current = current.expression;
  }
  return current;
}

/** Like {@link unwrapExpression}, for any node. */
export function unwrapNode(node) {
  let current = node;
  while (
    current.type === 'ParenthesizedExpression' ||
    current.type === 'TSAsExpression' ||
    current.type === 'TSSatisfiesExpression' ||
    current.type === 'TSTypeAssertion' ||
    current.type === 'TSNonNullExpression' ||
    current.type === 'TSInstantiationExpression'
  ) {
    current = current.expression;
  }
  return current;
}

/** The member name when `node` is `<module>.<member>` for one of the module's local names, else null. */
export function moduleMemberName(node, names, module) {
  if (node === null || node === undefined) {
    return null;
  }
  const expression = node.type === 'TSInstantiationExpression' ? node.expression : node;
  if (
    expression.type !== 'MemberExpression' ||
    expression.computed ||
    expression.object.type !== 'Identifier' ||
    !(names.get(module)?.has(expression.object.name) ?? false) ||
    expression.property.type !== 'Identifier'
  ) {
    return null;
  }
  return expression.property.name;
}

/** The member name when `node` is a call of `<module>.<member>(...)`, else null. */
export function moduleCallName(node, names, module) {
  return node?.type === 'CallExpression'
    ? moduleMemberName(unwrapExpression(node.callee), names, module)
    : null;
}

/** The parts of `class X extends Context.Service<...>()("key", options) {}`. */

/** Read a Context.Service class declaration, or null when the class is not one. */
export function serviceClass(node, names) {
  if (node.superClass === null) {
    return null;
  }
  const superClass = unwrapExpression(node.superClass);
  if (superClass.type !== 'CallExpression') {
    return null;
  }
  const factory = unwrapExpression(superClass.callee);
  if (
    factory.type !== 'CallExpression' ||
    moduleMemberName(unwrapExpression(factory.callee), names, 'Context') !== 'Service'
  ) {
    return null;
  }
  const optionsArgument = superClass.arguments[1];
  const options =
    optionsArgument !== undefined && optionsArgument.type !== 'SpreadElement'
      ? unwrapExpression(optionsArgument)
      : null;
  return {
    name: node.id?.name ?? null,
    node,
    options: options?.type === 'ObjectExpression' ? options : null,
  };
}

/** The innermost class whose body contains `node`, or null. */
export function enclosingClass(node) {
  let current = node.parent;
  while (current !== null) {
    if (current.type === 'ClassBody') {
      return current.parent.type === 'ClassDeclaration' || current.parent.type === 'ClassExpression'
        ? current.parent
        : null;
    }
    current = current.parent;
  }
  return null;
}

/** Whether `node` names the service class: `this` inside its static members, or its class name. */
function isClassReference(node, service) {
  if (node === null || node === undefined) {
    return false;
  }
  const expression = unwrapNode(node);
  if (expression.type === 'ThisExpression') {
    return true;
  }
  return (
    expression.type === 'Identifier' && service.name !== null && expression.name === service.name
  );
}

/** The member name when `node` is `this.<member>` or `<ClassName>.<member>`, else null. */
export function classMemberName(node, service) {
  if (node === null || node === undefined) {
    return null;
  }
  const expression = unwrapNode(node);
  if (
    expression.type !== 'MemberExpression' ||
    expression.computed ||
    expression.property.type !== 'Identifier' ||
    !isClassReference(expression.object, service)
  ) {
    return null;
  }
  return expression.property.name;
}

/** The name of a non-computed property key, or null. */
export function keyName(key) {
  if (key.type === 'Identifier' || key.type === 'PrivateIdentifier') {
    return key.name;
  }
  if (key.type === 'Literal' && typeof key.value === 'string') {
    return key.value;
  }
  return null;
}

/** The `name` property of an object expression, or null. */
function objectProperty(object, name) {
  for (const property of object.properties) {
    if (property.type === 'Property' && !property.computed && keyName(property.key) === name) {
      return property;
    }
  }
  return null;
}

/** A static class property or method, with its name. */

/** Every non-computed static member of a class. */
export function staticMembers(node) {
  const members = [];
  for (const element of node.body.body) {
    if (
      (element.type !== 'PropertyDefinition' && element.type !== 'MethodDefinition') ||
      !element.static ||
      element.computed
    ) {
      continue;
    }
    const name = keyName(element.key);
    if (name === null) {
      continue;
    }
    members.push({ name, node: element, value: element.value });
  }
  return members;
}

/** The expressions that construct the service: the options `make` and a static `make`. */
export function serviceMakes(service) {
  const makes = [];
  const optionsMake = service.options === null ? null : objectProperty(service.options, 'make');
  if (optionsMake !== null) {
    makes.push(optionsMake.value);
  }
  for (const member of staticMembers(service.node)) {
    if (member.name === 'make' && member.value !== null) {
      makes.push(member.value);
    }
  }
  return makes;
}

const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;

/** Whether the file is a `*.test.*` or `*.spec.*` file. */
export const isTestFile = (filename) => TEST_FILE.test(filename.replaceAll('\\', '/'));

const skippedKeys = new Set(['parent', 'loc', 'range', 'start', 'end']);

const isNode = (value) =>
  typeof value === 'object' && value !== null && 'type' in value && typeof value.type === 'string';

/** Visit every descendant of `node`. Return false from `visit` to skip a node's children. */
export function walk(node, visit) {
  if (!visit(node)) {
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (skippedKeys.has(key)) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (isNode(item)) {
          walk(item, visit);
        }
      }
    } else if (isNode(value)) {
      walk(value, visit);
    }
  }
}

/** Whether any descendant of `node`, including itself, satisfies `predicate`. */
export function contains(node, predicate) {
  let found = false;
  walk(node, (current) => {
    if (found) {
      return false;
    }
    if (predicate(current)) {
      found = true;
    }
    return !found;
  });
  return found;
}

/** A function expression, arrow, or declaration. */

/** Whether `node` is a function expression, arrow, or declaration. */
export const isFunction = (node) =>
  node?.type === 'ArrowFunctionExpression' ||
  node?.type === 'FunctionExpression' ||
  node?.type === 'FunctionDeclaration';

/** The return statements of a function body, without descending into nested functions. */
export function ownReturns(body) {
  const returns = [];
  walk(body, (node) => {
    if (node !== body && isFunction(node)) {
      return false;
    }
    if (node.type === 'ReturnStatement') {
      returns.push(node);
    }
    return true;
  });
  return returns;
}

/** The expressions a function produces: its expression body or the arguments of its own returns. */
export function returnedExpressions(fn) {
  if (fn.body === null) {
    return [];
  }
  if (fn.body.type !== 'BlockStatement') {
    return [fn.body];
  }
  return ownReturns(fn.body).flatMap((statement) =>
    statement.argument === null ? [] : [statement.argument],
  );
}

const isPipeMember = (node) =>
  node.type === 'MemberExpression' &&
  !node.computed &&
  node.property.type === 'Identifier' &&
  node.property.name === 'pipe';

/** For `x.pipe(...)`, the receiver `x`; otherwise null. */
export function pipeReceiver(node) {
  if (node.type !== 'CallExpression') {
    return null;
  }
  const callee = unwrapExpression(node.callee);
  return isPipeMember(callee) ? unwrapExpression(callee.object) : null;
}

/**
 * The steps that run before `call` when it is an argument of a pipeline-like call such as `x.pipe(a, call)`,
 * `pipe(x, a, call)`, or `Effect.fn("name")(body, a, call)`, including earlier `.pipe(...)` receivers.
 */
export function precedingSteps(call) {
  const parent = call.parent;
  if (parent?.type !== 'CallExpression') {
    return [];
  }
  const index = parent.arguments.indexOf(call);
  if (index < 0) {
    return [];
  }
  const steps = [];
  let receiver = pipeReceiver(parent);
  while (receiver !== null) {
    steps.push(receiver);
    if (receiver.type === 'CallExpression') {
      steps.push(...receiver.arguments);
    }
    receiver = pipeReceiver(receiver);
  }
  steps.push(...parent.arguments.slice(0, index));
  return steps;
}

/** The initializer of the single declarator an identifier resolves to, or the declared function. */
export function resolveInitializer(sourceCode, identifier) {
  const variable = resolveIdentifier(sourceCode, identifier);
  if (variable === null || variable.defs.length !== 1) {
    return null;
  }
  const [definition] = variable.defs;
  if (definition === undefined) {
    return null;
  }
  if (definition.type === 'FunctionName' && definition.node.type === 'FunctionDeclaration') {
    return definition.node;
  }
  if (definition.type !== 'Variable' || definition.node.type !== 'VariableDeclarator') {
    return null;
  }
  return definition.node.init ?? null;
}

/** The generator passed to `Effect.gen(...)`, or null when `node` is not such a call. */
export function genFunction(node, names) {
  if (moduleCallName(node, names, 'Effect') !== 'gen' || node.type !== 'CallExpression') {
    return null;
  }
  const body = node.arguments.at(-1);
  return body?.type === 'FunctionExpression' ? body : null;
}

/**
 * The generator body that builds a service from a make expression: `Effect.gen(function* () {...})`, optionally
 * followed by `.pipe(...)`, or an arrow that returns one.
 */
export function makeGenerator(make, names) {
  let expression = unwrapExpression(make);
  if (expression.type === 'ArrowFunctionExpression' || expression.type === 'FunctionExpression') {
    const [returned] = returnedExpressions(expression);
    if (returned === undefined) {
      return null;
    }
    expression = unwrapExpression(returned);
  }
  let receiver = pipeReceiver(expression);
  while (receiver !== null) {
    expression = receiver;
    receiver = pipeReceiver(expression);
  }
  return genFunction(expression, names);
}
