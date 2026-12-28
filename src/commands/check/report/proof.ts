import { readFileSync, rmSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

import { isJsonObject, parsedObject } from '../../../../lint/kit/project/json.js';
import type { JsonObject } from '../../../../lint/kit/project/json.js';
import { workspaceMembers } from '../../../../lint/kit/project/workspace-members.js';
import { askedOf } from '../../mutation/asked.js';
import { memberRuns, unownedRange } from '../../mutation/members.js';
import { meetsBar } from '../../mutation/roles.js';
import { CHECK_SCOPE_SEPARATOR } from '../passes/passes.js';

export type ProvenStage = 'check' | 'mutation' | 'test';

export type Inputs = Readonly<Record<string, string>>;

export type Proof = {
    at: string;
    inputs: Inputs;
    key: string;
    run: null | string;
    stage: ProvenStage;
    verdict: JsonObject | null;
    where: string;
};

function greenPass(pass: unknown): pass is { label: string } {
    return (
        isJsonObject(pass) &&
        pass.status === 0 &&
        pass.firstError === null &&
        typeof pass.label === 'string' &&
        pass.label.trim() !== '' &&
        typeof pass.seconds === 'number' &&
        Number.isFinite(pass.seconds) &&
        pass.seconds >= 0
    );
}

const count = (value: unknown): value is number =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

type Pass = { label: string };

function memberPasses(
    members: readonly string[],
    passes: readonly Pass[],
    args: readonly string[],
): boolean {
    const { ranges } = askedOf(args);
    if (ranges !== undefined && unownedRange(members, ranges) !== undefined) {
        return false;
    }
    const selected = memberRuns(members, { cold: false, since: undefined, ranges });
    return isDeepStrictEqual(
        selected.map(({ member }) => member),
        passes.map(({ label }) => label),
    );
}

function glueSurvivor(row: unknown) {
    return (
        isJsonObject(row) &&
        row.role === 'glue' &&
        count(row.line) &&
        count(row.column) &&
        [row.file, row.report, row.mutator, row.replacement].every(
            (field) => typeof field === 'string',
        )
    );
}

type Measurement = { combined: boolean; passes: readonly Pass[] };

function passingMeasurement(
    { combined, passes, total }: Measurement & { total: number },
    detected: number,
    judged: number,
    bar: number,
) {
    // invariant: skipped measurement can have no passes. Members can use different bars.
    return (
        (passes.length > 0 || (total === 0 && judged === 0)) &&
        (meetsBar(detected, judged, bar) || combined)
    );
}

function consistentGlue(glue: unknown, total: number, measurement: Measurement): boolean {
    return (
        isJsonObject(glue) &&
        count(glue.detected) &&
        glue.detected <= total &&
        Array.isArray(glue.survivors) &&
        glue.survivors.every(glueSurvivor) &&
        count(glue.judged) &&
        glue.judged === glue.detected + glue.survivors.length &&
        typeof glue.bar === 'number' &&
        glue.bar >= 0 &&
        glue.bar <= 1 &&
        passingMeasurement({ ...measurement, total }, glue.detected, glue.judged, glue.bar)
    );
}

function greenMutation(
    result: unknown,
    project: string,
    passes: readonly Pass[],
    args: readonly string[],
): boolean {
    const members = workspaceMembers(project);
    const workspace = members.length > 0;
    if (workspace && !memberPasses(members, passes, args)) {
        return false;
    }
    if (result === null) {
        return passes.length === 0 || workspace;
    }
    const measurement = { combined: workspace && passes.length > 1, passes };
    return (
        isJsonObject(result) &&
        result.unrun === 0 &&
        Array.isArray(result.survivors) &&
        result.survivors.length === 0 &&
        typeof result.range === 'string' &&
        count(result.detected) &&
        consistentGlue(result.glue, result.detected, measurement)
    );
}

type Request = Pick<Proof, 'inputs' | 'key' | 'stage'> & { args: readonly string[] };

function greenFor(
    project: string,
    verdict: JsonObject | null,
    { inputs, stage, args }: Request,
): boolean {
    if (verdict?.command !== stage || verdict.status !== 0) {
        return false;
    }
    const { passes } = verdict;
    if (!Array.isArray(passes) || !passes.every(greenPass)) {
        return false;
    }
    if (stage === 'check') {
        const scope = new Set(inputs.scope?.split(CHECK_SCOPE_SEPARATOR));
        const required = (name: string, label: string): boolean =>
            !scope.has(name) || passes.some((pass) => pass.label === label);

        return (
            verdict.mutation === null &&
            required('config', 'Config (one file)') &&
            required('names', 'Names (tree)') &&
            required('secrets', 'Secrets (credentials)')
        );
    }
    return greenMutation(verdict.mutation, project, passes, args);
}

function decoded(project: string, proof: JsonObject, request: Request): Proof | undefined {
    const { inputs, key, stage } = request;
    const { at, where } = proof;
    const same = JSON.stringify(proof.inputs) === JSON.stringify(inputs);
    const run = typeof proof.run === 'string' ? proof.run : null;
    const verdict = isJsonObject(proof.verdict) ? proof.verdict : null;

    if (stage === 'test' ? proof.verdict !== null : !greenFor(project, verdict, request)) {
        return undefined;
    }

    return same &&
        proof.key === key &&
        proof.stage === stage &&
        typeof at === 'string' &&
        Number.isFinite(Date.parse(at)) &&
        typeof where === 'string'
        ? { at, inputs, key, run, stage, verdict, where }
        : undefined;
}

export function proofOf(
    project: string,
    file: string,
    requested: Request,
    cold: boolean,
): Proof | undefined {
    if (cold) {
        // hazard: a failed or interrupted retry must not leave the old green in force.
        rmSync(file, { force: true });
        return undefined;
    }
    let proof: JsonObject;
    try {
        proof = parsedObject(readFileSync(file, 'utf8'));
    } catch {
        // hazard: a missing proof and an interrupted write both call for a fresh run.
        return undefined;
    }
    return decoded(project, proof, requested);
}
