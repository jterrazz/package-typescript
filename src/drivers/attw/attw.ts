import { installedBinary } from '../../../lint/kit/project/package-root.js';

export const attwBinary = (): string =>
    installedBinary('attw', () => import.meta.resolve('@arethetypeswrong/cli/package.json'));
