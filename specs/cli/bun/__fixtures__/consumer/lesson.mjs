import { refusal } from '@jterrazz/typescript/rules';

process.stdout.write(`${refusal({ fix: 'f', found: 'g', read: 'docs/a.md#b', why: 'w' })}\n`);
