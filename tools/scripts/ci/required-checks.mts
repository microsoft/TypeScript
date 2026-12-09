import { resolve } from "node:path"
import { fileURLToPath } from "node:url";

export  const REQUIRED_JOBS = [
    "build",
    "codegen",
    "release-build",
    "extension",
    "format",
    "generate",
    "go-test",
    "go-test-wasm",
    "lint",
    "misc",
    "package-feed-proxy",
    "smoke",
    "test",
    "test-extra",
    "tidy",
] as const;

export interface WorkflowContext {
    eventName: string;
    repository: string;
}

export interface DependencyResult {
    result?: unknown
}

export interface PolicyReport {
    passed: boolean;
    accepted: string[];
    expectedSkips: string[];
    failures: string[];
}

function isRecord (value: unknown): value is Record<string, unknown> {
    return typeof value === "object"
        && value !== null
        && !Array.isArray(value);
}

export function isExpectedSkip(
    jobName: string,
    context: WorkflowContext,
): boolean {
    if(jobName === "release-build") {
        return context.repository !== "microsoft/Typescript"
            || context.eventName === "merge_group"
    }

    if(jobName === "go-test-wasm") {
        return context.eventName === "merge_group"
    }

    return false;
}

export function evaluateRequiredChecks(
    context: WorkflowContext,
    needsValue: unknown,
): PolicyReport {
    const accepted: string[] = [];
    const expectedSkips: string[] = [];
    const failures: string[] = [];

    const supportedEvents = new Set([
        "push",
        "pull_request",
        "merge_group",
    ]);

    if (!supportedEvents.has(context.eventName)) {
        failures.push(
            `Unsupported workflow event: ${context.eventName}`,
        );
    }

    if (
        typeof context.repository !== "string"
        || context.repository.trim().length === 0
    ) {
        failures.push("Repository context is missing or invalid.");
    }

    if (!isRecord(needsValue)) {
        failures.push("The needs input must be a valid object.");

        return {
            passed: false,
            accepted,
            expectedSkips,
            failures,
        };
    }

    const needs = needsValue;
    const requiredJobNames = new Set<string>(REQUIRED_JOBS);

    for (const jobName of Object.keys(needs)) {
        if (!requiredJobNames.has(jobName)) {
            failures.push(
                `Unknown dependency found: ${jobName}`,
            );
        }
    }

    for (const jobName of REQUIRED_JOBS) {
        if (!Object.hasOwn(needs, jobName)) {
            failures.push(
                `Required dependency is missing: ${jobName}`,
            );

            continue;
        }

        const dependency = needs[jobName];

        if (!isRecord(dependency)) {
            failures.push(
                `Dependency data is invalid: ${jobName}`,
            );

            continue;
        }

        const result = dependency.result;

        if (result === "success") {
            accepted.push(jobName);
            continue;
        }

        if (result === "skipped") {
            if (isExpectedSkip(jobName, context)) {
                expectedSkips.push(jobName);
            }
            else {
                failures.push(
                    `Unexpected skipped dependency: ${jobName}`,
                );
            }

            continue;
        }

        failures.push(
            `Dependency ${jobName} returned an unacceptable result: ${String(result)}`,
        );
    }

    return {
        passed: failures.length === 0,
        accepted,
        expectedSkips,
        failures,
    };
}

function main(): void {
    const eventName = process.env.EVENT_NAME;
    const repository = process.env.REPOSITORY;
    const needsJson = process.env.NEEDS;

    if(!eventName || !repository || !needsJson) {
        console.error("Required Check evaluation is missing environment Vars");
        process.exitCode = 1;
        return;
    }
    let needsValue: unknown;

    try {
        needsValue = JSON.parse(needsJson);
    }catch {
        console.error("The NEED environment vairiable contains invalid JSON");
        process.exitCode
        return;
    }

    const report = evaluateRequiredChecks({eventName, repository}, needsValue);

    console.log("RequiredCheck Policy report");
    console.log(`Accepted Jobs: ${report.accepted.join(", ") || "None"}`);
    console.log(`Expected Skips: ${report.expectedSkips.join(", ") || "None"}`)
    if(report.failures.length > 0) {
        console.error("Policy failures");
        for (const failure of report.failures) {
            console.error(`- ${failure}`);
        }
        process.exitCode = 1;
        return;
    }
    console.log("Required Checks Passed");
}

if (
    process.argv[1]
        && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])
){
    main();
}

