export default {
  meta: {
    type: 'suggestion',
    docs: { description: 'Запрещает комментарии в коде' },
    schema: [],
    messages: { noComments: 'Комментарии в коде запрещены.' },
  },
  create(context) {
    return {
      Program() {
        context.sourceCode.getAllComments().forEach((comment) => {
          context.report({ loc: comment.loc, messageId: 'noComments' });
        });
      },
    };
  },
};
