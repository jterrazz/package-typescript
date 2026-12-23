import { defineConfig } from '@jterrazz/typescript/config';

const contributed = (name: string, judgesContent: boolean) => ({
    baseline: [name],
    checker: {
        label: `${name} checks`,
        module: new URL(`./presets/${name}.mjs`, import.meta.url).pathname,
    },
    judgesContent,
    name,
    package: name,
});

export default defineConfig({
    kind: 'content',
    presets: [contributed('pages', true), contributed('code', false)],
});
