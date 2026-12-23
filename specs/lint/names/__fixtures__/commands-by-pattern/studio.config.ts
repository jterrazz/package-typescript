export default {
    kind: 'cli',
    platform: 'node',
    typescript: {
        commands: {
            '**/*.ts': 'every module of the unit, declared a command at once',
            'src/greet.bin.ts': 'the greeting, built into its own program',
        },
    },
};
