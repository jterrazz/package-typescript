import { describe, expect, test, vi } from 'vitest';

import { inScratch } from '../../../../../lint/kit/checker/ending.js';
import { logsIn } from '../../report/logs.js';
import { launched } from '../launched.js';
import type { Launched } from '../launched.js';
import { toolConfigs, toolsOf } from '../setup.js';
import { started, writersDone, writersOf } from '../started.js';

const pending = (): { release: () => void; writer: Launched } => {
    const settled = Promise.withResolvers<number>();

    return {
        release: () => {
            settled.resolve(0);
        },
        writer: launched('slow', settled.promise),
    };
};

describe('started', () => {
    test.each([0, 1, undefined])(
        'publish — starts packing after the selected Knip pass ends (Knip status %s)',
        async (knip) => {
            // Given - a published library whose prepare script can replace dist during packing
            const tools = toolsOf();
            const calls: string[] = [];
            const reading = Promise.withResolvers<string>();
            const verdict = Promise.withResolvers<number>();
            const driver = await import('../../../../drivers/run.js');
            using launch = vi.spyOn(driver, 'run').mockImplementation(async (command, args) => {
                if (command === tools.knip) {
                    reading.resolve(command);
                    const status = await verdict.promise;
                    calls.push('Knip ended');

                    return status;
                }
                calls.push(args[1] ?? '');

                return 0;
            });

            // When - packing is requested with or without the import check
            const passes = await inScratch(async (directory) => {
                const empty = { nothing: false, paths: [] };

                const launching = started(
                    {
                        configs: toolConfigs(),
                        declarations: new Map([['.', { kind: 'library', platform: 'node' }]]),
                        driftArgs: [],
                        fix: false,
                        formatTargets: empty,
                        lintTargets: empty,
                        logs: logsIn(directory),
                        members: [],
                        selected: (name) =>
                            name === 'publish' || (knip !== undefined && name === 'knip'),
                        tools,
                    },
                    undefined,
                );

                await Promise.race([reading.promise, launching]);
                verdict.resolve(knip ?? 0);
                const running = await launching;

                return [await running.knip?.status, await running.publish[0]?.status];
            });

            // Then - packing still runs once and never overlaps the import check
            expect(passes).toStrictEqual([knip, 0]);
            expect(launch).toHaveBeenCalledTimes(knip === undefined ? 1 : 2);
            expect(calls).toStrictEqual(
                knip === undefined ? ['publish'] : ['Knip ended', 'publish'],
            );
        },
    );

    test('writersOf — the writing passes of a fix, in the order the formatter waits for them, and the absent ones kept as absent', () => {
        // Given - seven passes, two of them not selected, the architecture run once per unit
        const one = launched('architecture-root', Promise.resolve(0));
        const member = launched('architecture-apps-web', Promise.resolve(0));
        const two = launched('comments', Promise.resolve(0));
        const three = launched('names', Promise.resolve(0));

        // Then - each unit's run, then the other places, in the alphabet of the launch
        expect(
            writersOf({
                architecture: [one, member],
                astro: undefined,
                comments: two,
                config: undefined,
                gitignore: undefined,
                names: three,
                suppressions: undefined,
            }),
        ).toStrictEqual([one, member, undefined, two, undefined, undefined, three, undefined]);
    });

    test('writersDone — ends once every writer has ended, a failed one and an absent one included, and not before', async () => {
        // Given - a writer that ends later, a writer that fails, and an absent one
        const slow = pending();
        const failing = launched('failing', Promise.reject(new Error('boom')));
        const ended: string[] = [];

        // When - the formatter's wait begins, and the slow writer is still running
        const afterWriters = async (): Promise<void> => {
            await writersDone([slow.writer, failing, undefined]);
            ended.push('done');
        };
        const waiting = afterWriters();
        await new Promise((resolve) => {
            setImmediate(resolve);
        });
        const whileRunning = [...ended];
        slow.release();
        await waiting;

        // Then - it did not end while the slow writer ran, and it ended when the writer did
        expect([whileRunning, ended]).toStrictEqual([[], ['done']]);
    });
});
