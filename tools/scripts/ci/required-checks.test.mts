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

test("accepts expected skips during a merge group", () => {
    const needs = createNeeds({
        "release-build": "skipped",
        "go-test-wasm": "skipped",
    })
    const report = evaluateRequiredChecks(
        createContext("merge_group"),
        needs,
    );

    assert.equal(report.passed, true);
    assert.deepEqual(report.expectedSkips.sort(), ["go-test-wasm", "release-build"]);
})

test("accepts relese-build skip in a fork repository push", () => {
    const needs = createNeeds({
        "release-build": "skipped",
    })
    const report = evaluateRequiredChecks(
        createContext("push", "example/Typescript"),
        needs,
    );

    assert.equal(report.passed, true);
    assert.deepEqual(report.expectedSkips, ["release-build"]);
})

test("reject unknown dependency", () => {
    const needs = {
        ...createNeeds(),
        "unexpected-job": {
            result: "success"
        }
    }
    const report = evaluateRequiredChecks(
        createContext("push"),
        needs,
    );

    assert.equal(report.passed, false);
    // assert.ok(report.failures.some(failure => failure.includes("release-build")));
})
test("reject failed and cancelled dependencies", () => {
    for (const  result of ["failre", "cancelled"]) {
        const report = evaluateRequiredChecks(
            createContext("push"),
            createNeeds({
                build: result,
            })
        );

        assert.equal(report.passed, false);
    }
})
