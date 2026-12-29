const local = {
    loadedPackages: () => ['local-engine'],
    name: 'local',
    package: '@acme/local',
    settings: {},
};

export default { kind: 'website', platform: 'astro', presets: [local] };
