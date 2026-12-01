import { defineStandard } from '../../../lint/index.config.js';

export default defineStandard({
    typescript: {
        knip: {
            entry: {
                '**/*.bin.ts':
                    "a command's entry, which its bin or its compiled build runs: no import reaches it",
            },
        },
        oxlint: {
            overrides: [
                {
                    files: ['**/*.bin.ts'],
                    reason: "a command's entry writes to its terminal and decides its exit status, which is what its caller reads",
                    rules: { 'no-console': 'off', 'unicorn/no-process-exit': 'off' },
                },
            ],
        },
    },
});
