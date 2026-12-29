import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, onTestFinished, test } from 'vitest';

import { binaryIn, HOISTED_BESIDE_PACKAGE, installedBinary } from '../package-root.js';

describe('package-root', () => {
    test('a linked tool wins without consulting the manifest', () => {
        // Given - the package manager linked the compiler
        const linked = binaryIn('tsc', HOISTED_BESIDE_PACKAGE);

        // Then - a missing manifest cannot displace the installed shim
        expect(linked).not.toBe('tsc');
        expect(installedBinary('tsc', () => 'missing')).toBe(linked);
    });

    test('the manifest can locate an unlinked tool only by its executable entry', () => {
        // Given - a local tool in a directory with spaces and one executable beside a plain file
        const root = mkdtempSync(join(tmpdir(), 'tool with spaces-'));
        onTestFinished(() => {
            rmSync(root, { force: true, recursive: true });
        });
        const path = join(root, 'package.json');
        const manifest = () => pathToFileURL(path).href;
        const program = join(root, 'cli.js');
        writeFileSync(program, '#!/usr/bin/env node\n', { mode: 0o700 });
        writeFileSync(
            path,
            JSON.stringify({ bin: { standalone: './cli.js', document: './package.json' } }),
        );

        // Then - missing packages, absent entries and data files retain the normal PATH lookup
        expect(installedBinary('standalone', manifest)).toBe(program);
        expect(installedBinary('document', manifest)).toBe('document');
        expect(installedBinary('unlisted', manifest)).toBe('unlisted');
        expect(installedBinary('unlinked', () => pathToFileURL(join(root, 'missing')).href)).toBe(
            'unlinked',
        );
    });
});
