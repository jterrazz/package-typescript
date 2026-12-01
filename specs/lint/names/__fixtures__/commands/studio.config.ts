export default {
    kind: 'cli',
    platform: 'bun',
    typescript: {
        commands: {
            'src/engine/engine.bin.ts': 'the engine, compiled to one binary',
            'src/gone.bin.ts': 'a command whose entry was deleted',
            'src/report.ts': 'a module declared a command under its own name',
            'src/shared/shared.bin.ts': 'a module the engine imports, declared a command',
        },
    },
};
