import { installedBinary } from '../../../lint/kit/project/package-root.js';

export const lsLintBinary = (): string =>
    installedBinary('ls-lint', () => import.meta.resolve('@ls-lint/ls-lint/package.json'));
