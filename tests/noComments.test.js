import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import noComments from '../eslint-rules/no-comments.js';

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester();

ruleTester.run('no-comments', noComments, {
  valid: [
    'const answer = 42;',
    "const url = 'https://example.com';",
    'const text = "// не комментарий";',
    'const pattern = /\\/\\*.*\\*\\//;',
  ],
  invalid: [
    {
      code: '// строчный комментарий\nconst a = 1;',
      errors: [{ messageId: 'noComments', line: 1 }],
    },
    {
      code: 'const a = 1; /* блочный */',
      errors: [{ messageId: 'noComments', line: 1 }],
    },
    {
      code: '/**\n * JSDoc\n */\nfunction f() {}',
      errors: [{ messageId: 'noComments', line: 1 }],
    },
    {
      code: '// eslint-disable-next-line no-undef\nfoo();',
      errors: [{ messageId: 'noComments', line: 1 }],
    },
    {
      code: '// первый\nconst a = 1;\n// второй',
      errors: [
        { messageId: 'noComments', line: 1 },
        { messageId: 'noComments', line: 3 },
      ],
    },
  ],
});
