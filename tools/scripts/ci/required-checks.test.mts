import assert from "node:assert/strict";
import test from "node:test";

import {
    evaluateRequiredChecks,
    REQUIRED_JOBS,
    type WorkflowContext
} from "./required-checks.mts";

function createNeeds(
    overrides: Record<string, string> = {},
): Record<string, {result: string}> {
    return Object.fromEntries(
        REQUIRED_JOBS.map((jobName:string) => [
            jobName,
            {
                result: overrides[jobName] ?? "success"
            }
        ])
    )
}

function createContext(
    eventName: string,
    repository = "arrikk/Typescript"
): WorkflowContext {
    return {
        eventName,
        repository
    }
}

test("accepts a successful push in the main repository", () => {
    const report = evaluateRequiredChecks(
        createContext("push"),
        createNeeds(),
    );

    assert.equal(report.passed, true);
    assert.equal(report.failures.length, 0);
})

test("accepts a successful pull request in the main repository", () => {
    const report = evaluateRequiredChecks(
        createContext("pull_request"),
        createNeeds(),
    );

    assert.equal(report.passed, true);
    assert.equal(report.failures.length, 0);
})
