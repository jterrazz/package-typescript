export default {
    kind: 'library',
    platform: 'node',
    typescript: {
        commands: { 'src/tool.bin.ts': 'a program a library declares a command' },
    },
};
