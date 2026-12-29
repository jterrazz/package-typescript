import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import { KNIP_PRESET } from '../../../presets/knip/config.js';
import { knipSettingsOf, withProjectTools } from '../settings.js';

function project(): string {
    const unit = mkdtempSync(join(tmpdir(), 'knip tools-'));
    onTestFinished(() => {
        rmSync(unit, { force: true, recursive: true });
    });

    return unit;
}

describe('settings', () => {
    test('a module accounts for Go only when its own script calls it', () => {
        // Given - a plain package, a Makefile, a Go module and both files beside an existing setting
        const units = [project(), project(), project(), project()] as const;
        const settings = knipSettingsOf({ knip: { ignoreBinaries: { local: 'a host tool' } } });
        for (const unit of [units[1], units[3]]) {
            writeFileSync(join(unit, 'Makefile'), 'all:\n');
        }
        for (const unit of [units[2], units[3]]) {
            writeFileSync(join(unit, 'go.mod'), 'module example\n');
        }

        for (const unit of [units[1], units[3]]) {
            writeFileSync(
                join(unit, 'package.json'),
                JSON.stringify({ scripts: { build: 'make check && go test ./...' } }),
            );
        }

        // Then - Knip already recognises make, and a module without a Go command gives no extra permission
        expect(KNIP_PRESET.ignoreBinaries).toBeUndefined();
        expect(units.map((unit) => withProjectTools(unit, settings).ignoreBinaries)).toStrictEqual([
            ['local'],
            ['local'],
            ['local'],
            ['local', 'go'],
        ]);
    });

    test('an Ox command must be supplied by the declared toolchain and executable in the project', () => {
        // Given - two local shims, a directory and an absent tool
        const unit = project();
        const bin = join(unit, 'node_modules/.bin');
        mkdirSync(bin, { recursive: true });
        const installed = () => withProjectTools(unit, knipSettingsOf({})).ignoreBinaries;
        const lint = join(bin, 'oxlint');
        const format = join(bin, 'oxfmt');
        writeFileSync(lint, '#!/bin/sh\n', { mode: 0o755 });
        const scripts = { format: 'node generate.js&&oxfmt src', lint: 'oxlint --deny-warnings' };
        writeFileSync(join(unit, 'package.json'), JSON.stringify({ scripts }));
        const orphan = installed();

        // When - the scripts become available one at a time
        writeFileSync(
            join(unit, 'package.json'),
            JSON.stringify({ devDependencies: { '@jterrazz/typescript': '13' } }),
        );
        const dormant = installed();
        writeFileSync(
            join(unit, 'package.json'),
            JSON.stringify({ devDependencies: { '@jterrazz/typescript': '13' }, scripts }),
        );
        const partial = installed();
        mkdirSync(format);
        const directory = installed();
        rmSync(format, { recursive: true });
        writeFileSync(format, '#!/bin/sh\n', { mode: 0o644 });
        const inert = installed();
        chmodSync(format, 0o755);

        // Then - only commands npm can run are accounted for
        const active = installed();
        writeFileSync(
            join(unit, 'package.json'),
            JSON.stringify({
                devDependencies: { '@jterrazz/typescript': '13' },
                scripts: { build: 'oxfmt-wrapper | run-oxlint' },
            }),
        );
        expect([orphan, dormant, partial, directory, inert, active, installed()]).toStrictEqual([
            [],
            [],
            ['oxlint'],
            ['oxlint'],
            ['oxlint'],
            ['oxfmt', 'oxlint'],
            [],
        ]);
    });
});
