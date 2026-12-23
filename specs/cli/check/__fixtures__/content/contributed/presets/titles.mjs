export default {
    commands: {
        baseline: async () => () => {
            process.stdout.write('recorded titles, which hold no debt\n');

            return 0;
        },
    },
    passes: { titles: async () => ({ check: () => ({ findings: [] }) }) },
};
