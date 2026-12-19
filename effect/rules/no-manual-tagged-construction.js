import { propertyName } from '../shared/tagged-values.js';

const isTagProperty = (property) =>
  (property.key.type === 'Identifier' && property.key.name === '_tag') ||
  (property.key.type === 'Literal' && property.key.value === '_tag');

export const noManualTaggedConstructionRule = {
  createOnce(context) {
    return {
      ObjectExpression(node) {
        const tag = node.properties.find(
          (property) => property.type === 'Property' && propertyName(property) === '_tag',
        );
        if (tag !== undefined) {
          context.report({ messageId: 'manualConstruction', node: tag });
        }
      },
      PropertyDefinition(node) {
        if (isTagProperty(node)) {
          context.report({ messageId: 'manualDeclaration', node });
        }
      },
    };
  },
  meta: {
    docs: {
      description:
        'Construct tagged values with their existing Effect constructor instead of writing `_tag` manually.',
    },
    messages: {
      manualConstruction:
        'Use the existing Schema tagged `.make` or tagged class/error constructor instead of writing a literal `_tag` object.',
      manualDeclaration:
        'Declare tagged classes with Schema.TaggedClass, Schema.TaggedError, Data.TaggedClass, or Data.TaggedError instead of writing a literal `_tag` property.',
    },
    type: 'problem',
  },
};
