import { MUTATION_OUTPUT } from '../../../lint/kit/project/build-plan.js';
import { TEST_KEY_JOIN } from '../../../lint/kit/project/mutation-report.js';
import { dryRunWorkersPluginSource } from './dry-run-workers.js';
import { IN_PROCESS_VARIABLE, OBSERVED_TESTS_VARIABLE } from './mutant-setup.js';
import { KILLERS_VARIABLE, RECENT_KILLERS_VARIABLE } from './previous-killers.js';

// outside: Stryker 10 names a test by its suites and title joined with a space, where Vitest 5 joins them with ` > `: without this plugin every mutant runs no test and survives.
const TEST_NAME_PLUGIN_SOURCE = `const strykerTestNames = {
    configureVitest({ project }) {
        let pattern;
        Object.defineProperty(project.config, 'testNamePattern', {
            configurable: true,
            enumerable: true,
            get: () => pattern,
            set: (stated) => {
                pattern = stated === undefined ? undefined : new RegExp((stated instanceof RegExp ? stated.source : stated).replaceAll('\\\\-', '-').replaceAll(' ', '(?: > | )'), 'u');
            },
        });
    },
    name: 'stryker-test-names',
};`;

const PREVIOUS_KILLERS_SOURCE = `let killers;
const killerOf = (id) => {
    if (killers === undefined) {
        const file = process.env.${KILLERS_VARIABLE};
        killers = file !== undefined && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    }
    return killers[id];
};

const RECENT_KILLERS = 3;
let recentKillers = { bySource: new Map(), size: -1 };
const recentOf = (source) => {
    const file = process.env.${RECENT_KILLERS_VARIABLE};
    if (source === undefined || file === undefined || !existsSync(file)) {
        return [];
    }
    const { size } = statSync(file);
    if (size !== recentKillers.size) {
        const bySource = new Map();
        for (const line of readFileSync(file, 'utf8').split('\\n').slice(0, -1)) {
            const { killer, source: of } = JSON.parse(line);
            bySource.set(of, [killer, ...(bySource.get(of) ?? []).filter((one) => one !== killer)].slice(0, RECENT_KILLERS));
        }
        recentKillers = { bySource, size };
    }
    return recentKillers.bySource.get(source) ?? [];
};`;

// hazard: Vitest records a file a stopped run skipped as taking no time, so a duration read again after a mutant's run would send the files that run never reached to the front of the next; a mutant's sort reads each file's duration once, at its first, from the dry run's measure.
const RELEVANT_FIRST_CLASS_SOURCE = `const frozenDurations = new Map();

class RelevantFirst extends BaseSequencer {
    async sort(files) {
        const { root } = this.ctx.config;
        const { activeMutant, mode } = this.ctx.getRootProject().getProvidedContext();
        const timed = (key) => this.ctx.cache.getFileTestResults(key)?.duration ?? Number.POSITIVE_INFINITY;
        const took = (file) => {
            const key = \`\${file.project.name}:\${relative(root, file.moduleId)}\`;
            if (mode !== 'mutant') {
                return timed(key);
            }
            if (!frozenDurations.has(key)) {
                frozenDurations.set(key, timed(key));
            }
            return frozenDurations.get(key);
        };
        const source = mode === 'mutant' ? sourceOfMutant(root, String(activeMutant)) : undefined;
        const tests = source === undefined ? undefined : ranByFileOf();
        const relevant = (file) => tests === undefined || (tests.get(relative(root, file.moduleId)) ?? [undefined]).some((ran) => ran === undefined || ran.has(source));
        const killer = mode === 'mutant' ? killerOf(String(activeMutant)) : undefined;
        const killed = (file) => relative(root, file.moduleId) === killer;
        const recent = recentOf(source);
        const recency = (file) => {
            const at = recent.indexOf(relative(root, file.moduleId));
            return at === -1 ? recent.length : at;
        };
        return [...files].sort((a, b) => Number(killed(b)) - Number(killed(a)) || recency(a) - recency(b) || Number(relevant(b)) - Number(relevant(a)) || took(a) - took(b) || 0);
    }
}`;

// outside: Vitest runs the slowest file first, and Stryker stops a mutant's run at the first test that fails; the file whose test killed the mutant in the stage's last report runs first, then the files that killed the latest of this stage's mutants of its source, the latest first, then the files with a test whose processes ran a function of the mutant's source run first (a test that spawned nothing, or one the dry run could not follow, among them), since a mutant a spawned process only loaded is credited to every file that spawned one, and within each group the file the last run took least time over runs first, so a mutant a quick test detects never waits on a slow one.
export const relevantFirstSource = (
    mutated: readonly string[],
): string => `const mutantSources = new Map();
const mutated = ${JSON.stringify(mutated)};
const sourceOfMutant = (root, id) => {
    if (mutantSources.size === 0) {
        for (const source of mutated) {
            const text = existsSync(join(root, source)) ? readFileSync(join(root, source), 'utf8') : '';
            for (const [, one] of text.matchAll(/stryMutAct_9fa48\\("(\\d+)"\\)/gu)) {
                mutantSources.set(one, source);
            }
        }
    }
    return mutantSources.get(id);
};
let ranByFile;
const ranByFileOf = () => {
    if (ranByFile === undefined) {
        ranByFile = new Map();
        const folder = process.env.${OBSERVED_TESTS_VARIABLE};
        for (const name of folder !== undefined && existsSync(folder) ? readdirSync(folder) : []) {
            for (const { loaded, ran, test } of JSON.parse(readFileSync(join(folder, name), 'utf8'))) {
                const file = test.split('${TEST_KEY_JOIN}')[0];
                const held = ranByFile.get(file) ?? [];
                held.push(ran === undefined || (ran.length === 0 && loaded.length === 0) ? undefined : new Set(ran));
                ranByFile.set(file, held);
            }
        }
    }
    return ranByFile;
};

${PREVIOUS_KILLERS_SOURCE}

${RELEVANT_FIRST_CLASS_SOURCE}`;

// hazard: Stryker reads the tests of each file, and a file a mutant stops from loading holds none, so the mutant would read as survived; the file's failure is handed over as a failed test.
const LOAD_FAILURES_REPORTER_SOURCE = `const loadFailures = {
    onTestRunEnd(testModules) {
        for (const { task: file } of testModules) {
            if (file.result?.state === 'fail' && file.tasks.length === 0) {
                file.tasks.push({
                    file,
                    id: \`\${file.id}_loads\`,
                    meta: {},
                    mode: 'run',
                    name: 'the test file loads',
                    result: { errors: file.result.errors ?? [], state: 'fail' },
                    suite: file,
                    type: 'test',
                });
            }
        }
    },
};
`;

// hazard: Stryker runs Vitest in worker threads, where a native addon a spec loads (a database driver) can crash the process; the suite runs each test file in a process of its own, as Vitest does by default.
const OWN_PROCESSES_PLUGIN_SOURCE = `const ownProcesses = {
    configureVitest({ project }) {
        project.config.pool = 'forks';
    },
    name: 'stryker-own-processes',
};
`;

// invariant: a mutant the dry run ran in a test file's own process is live in the worker as its modules load, so its run gives each file a process of its own; a mutant only the processes a test spawns ran is live in each child from its start, so its run keeps the worker as the project's own test run does. The dry run gives each file its own, since a module loaded once per worker would credit its loading to the first file alone.
const OWN_WORKER_PLUGIN_SOURCE = `let inProcess;
const inProcessOf = () => {
    if (inProcess === undefined) {
        const folder = process.env.${IN_PROCESS_VARIABLE};
        inProcess = new Set((folder !== undefined && existsSync(folder) ? readdirSync(folder) : []).flatMap((name) => readFileSync(join(folder, name), 'utf8').split('\\n')));
    }
    return inProcess;
};
const ownWorker = {
    configureVitest({ project, vitest }) {
        const own = project.config.isolate;
        Object.defineProperty(project.config, 'isolate', {
            configurable: true,
            enumerable: true,
            get: () => {
                const { activeMutant, mode } = vitest.getRootProject().getProvidedContext();
                return mode !== 'mutant' || inProcessOf().has(String(activeMutant)) || own;
            },
            set: () => {},
        });
    },
    name: 'stryker-own-worker',
};
`;

/** What a stage's Vitest config runs: the suite, its dry run on the stage's test runners, or the module tests alone. */
export type VitestStage = { dryRunWorkers: number; suite: true } | { suite: false };

export function vitestConfigSource(
    { exclude, mutated }: { exclude: readonly string[]; mutated: readonly string[] },
    stage: VitestStage,
): string {
    const { suite } = stage;
    const kept = suite
        ? 'projects.filter((project) => project.test?.browser?.enabled !== true)'
        : "projects.filter((project) => project.test?.name === 'unit')";

    return `import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { mergeConfig } from 'vitest/config';
import { BaseSequencer } from 'vitest/node';

import declared from '../../vitest.config.ts';

const project = typeof declared === 'function' ? await declared({ command: 'serve', mode: 'test' }) : await declared;

${TEST_NAME_PLUGIN_SOURCE}

${relevantFirstSource(mutated)}

${LOAD_FAILURES_REPORTER_SOURCE}
${stage.suite ? `${OWN_PROCESSES_PLUGIN_SOURCE}\n${dryRunWorkersPluginSource(stage.dryRunWorkers)}\n${OWN_WORKER_PLUGIN_SOURCE}` : ''}
const projects = project.test?.projects ?? [];

const setup = resolve(${JSON.stringify(`${MUTATION_OUTPUT}/mutant-setup.mjs`)});

const listed = (files) => (files === undefined ? [] : [files].flat());

export default {
    ...project,
    test: {
        ...project.test,
        coverage: { enabled: false },
        reporters: [loadFailures],
        sequence: { ...project.test?.sequence, sequencer: RelevantFirst },
        projects: ${kept}.map((one) =>
            mergeConfig(
                { ...one, test: { ...one.test, setupFiles: [setup, ...listed(one.test?.setupFiles)] } },
                { plugins: [strykerTestNames${suite ? ', ownProcesses, dryRunWorkers, ownWorker' : ''}], test: { exclude: ${JSON.stringify(exclude)}${suite ? '' : ', isolate: true'} } },
            ),
        ),
    },
};
`;
}
