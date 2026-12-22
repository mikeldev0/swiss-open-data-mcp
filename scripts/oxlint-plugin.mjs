export default {
  meta: { name: 'swiss-mcp' },
  rules: {
    'no-explicit-unknown': {
      meta: {
        type: 'problem',
        schema: [],
        messages: {
          unexpected:
            'Do not use the explicit unknown type. Use a concrete type or validate at an external boundary.',
        },
      },
      create(context) {
        return {
          TSUnknownKeyword(node) {
            context.report({ node, messageId: 'unexpected' });
          },
        };
      },
    },
  },
};
