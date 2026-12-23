import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import type { ProjectIdentity } from '../../../../../lint/kit/project/project-kind.js';
import { holdsContentOnly, presetsJudging } from '../content.js';

function unitDeclaring(settings: null | string): string {
    const unit = mkdtempSync(join(tmpdir(), 'setup-'));
    onTestFinished(() => {
        rmSync(unit, { force: true, recursive: true });
    });
    if (settings !== null) {
        writeFileSync(join(unit, 'studio.config.ts'), settings);
    }

    return unit;
}

describe('content', () => {
    test('holdsContentOnly — is true for a unit that declares content, and false for a project and a unit that declares nothing', async () => {
        // Given - a content repository, a library and a folder with no settings file
        const content = unitDeclaring("export default { kind: 'content' };\n");
        const library = unitDeclaring("export default { kind: 'library', platform: 'node' };\n");
        const bare = unitDeclaring(null);

        // Then - only the first is a repository with no code
        expect([
            await holdsContentOnly(content),
            await holdsContentOnly(library),
            await holdsContentOnly(bare),
        ]).toStrictEqual([true, false, false]);
    });

    test('presetsJudging — a project is judged by every preset it lists, a repository with no code by those that judge content', () => {
        // Given - one preset that says it judges content and one that says nothing
        const presets = [
            { judgesContent: true, name: 'docs', package: '@acme/docs' },
            { name: 'test', package: '@acme/test' },
        ];
        const namesOf = (declaration: null | ProjectIdentity): string[] =>
            presetsJudging({ declaration, presets }).map(({ name }) => name);

        // Then - only the content declaration drops the second
        expect([
            namesOf({ kind: 'content', platform: 'node' }),
            namesOf({ kind: 'library', platform: 'node' }),
            namesOf(null),
        ]).toStrictEqual([['docs'], ['docs', 'test'], ['docs', 'test']]);
    });
});
