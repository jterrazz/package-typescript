import { test } from '@jterrazz/test/config';
import { defineConfig } from '@jterrazz/typescript/config';

export default defineConfig({
    kind: 'cli',
    platform: 'bun',
    presets: [test()],
    typescript: {
        commands: {
            'src/greet.bin.ts': 'the greet command, the bin the package publishes',
            'src/status/status.bin.ts':
                'the status command, compiled apart with bun build --compile',
        },
    },
});
