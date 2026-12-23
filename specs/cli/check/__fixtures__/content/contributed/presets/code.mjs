export default {
    commands: {
        baseline: async () => () => {
            process.stdout.write('recorded code\n');

            return 0;
        },
    },
    passes: {
        code: async () => ({
            check: () => ({
                findings: [
                    { message: 'judged by the code preset', path: 'README.md', rule: 'code/seen' },
                ],
            }),
        }),
    },
};
