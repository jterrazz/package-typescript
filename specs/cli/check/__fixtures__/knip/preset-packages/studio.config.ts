import { readdirSync } from 'node:fs';

const browsers = {
  loadedPackages: (root: string) => readdirSync(root).includes('index.ts') ? ['playwright'] : [],
  name: "browsers",
  package: "@acme/browsers",
  settings: {},
};

export default { presets: [browsers] };
