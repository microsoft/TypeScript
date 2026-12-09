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

test("accepts expected skips during amerge group", () => {
    const report = evaluateRequiredChecks(
        createContext("merge_group"),
        createNeeds({
            "release-build": "skipped",
            "go-test-wasm": "skipped"
        }),
    );

    assert.equal(report.passed, true);
    assert.deepEqual(report.expectedSkips.sort(), ["go-test-wasm", "release-build"]);
})
test("reject failed and cancelled dependencies", () => {
    for (const result of ["failure", "cancelled"]) {
        const report = evaluateRequiredChecks(
            createContext("push"),
            createNeeds({
                build: result,
            }),
        );
        assert.equal(report.passed, false);
    }
})

test("reject an unknown dependency", () => {
    const needs = {
        ...createNeeds(),
        "unexpected-job": {
            result: "success",
        },
    };

    const report = evaluateRequiredChecks(
        createContext("push"),
        needs
    )

    assert.equal(report.passed, false);
})
