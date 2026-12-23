export default {
    commands: {
        baseline: async () => () => {
            process.stdout.write('recorded pages\n');

            return 0;
        },
    },
    passes: {
        pages: async () => ({
            check: () => ({
                findings: [
                    { message: 'judged by the pages preset', path: 'README.md', rule: 'pages/seen' },
                ],
            }),
        }),
    },
};
