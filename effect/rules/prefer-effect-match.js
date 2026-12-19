const equalityOperators = new Set(['==', '===', '!=', '!==']);

const isLiteral = (node) =>
  node.type === 'Literal' || (node.type === 'TemplateLiteral' && node.expressions.length === 0);

export const preferEffectMatchRule = {
  createOnce(context) {
    const comparedValue = (node) => {
      if (node.type !== 'BinaryExpression' || !equalityOperators.has(node.operator)) {
        return undefined;
      }
      if (isLiteral(node.left)) {
        return context.sourceCode.getText(node.right);
      }
      if (isLiteral(node.right)) {
        return context.sourceCode.getText(node.left);
      }
      return undefined;
    };

    return {
      ConditionalExpression(node) {
        if (node.parent?.type === 'ConditionalExpression') {
          return;
        }
        const value = comparedValue(node.test);
        if (value === undefined) {
          return;
        }

        let alternate = node.alternate;
        let literalChecks = 1;
        while (alternate.type === 'ConditionalExpression') {
          if (comparedValue(alternate.test) !== value) {
            return;
          }
          literalChecks += 1;
          alternate = alternate.alternate;
        }

        if (literalChecks > 1) {
          context.report({ messageId: 'preferMatch', node });
        }
      },
    };
  },
  meta: {
    docs: {
      description: 'Use Match from Effect for chained literal ternaries over the same value.',
    },
    messages: {
      preferMatch: 'Use Match from Effect instead of a chained literal ternary.',
    },
    type: 'problem',
  },
};
