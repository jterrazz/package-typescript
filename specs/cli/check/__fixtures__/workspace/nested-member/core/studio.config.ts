export default {
    kind: 'library',
    platform: 'node',
    typescript: {
        architecture: {
            layers: [
                {
                    name: 'kernel-reaches-no-adapter',
                    from: { path: 'kernel/' },
                    to: { path: 'adapters/' },
                    why: 'the kernel of the core names no adapter',
                    fix: 'hand the adapter in from the entry',
                    read: 'docs/concepts/architecture.md#layers',
                },
            ],
        },
    },
};
