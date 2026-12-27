export interface APIDecision {
    decision: "mapped" | "omitted" | "low priority";
    target: string;
    notes: string;
}

export function checkAPIDecisions(
    decisions: ReadonlyMap<string, APIDecision>,
    oldAPI: ReadonlyMap<string, ReadonlySet<string>>,
    newAPI: ReadonlyMap<string, ReadonlySet<string>>,
    typeMappings: ReadonlyMap<string, string | readonly string[]>,
): void {
    const findings: string[] = [];
    for (const [reference, { decision, target }] of decisions) {
        const [oldType, member] = splitReference(reference);
        if (!oldAPI.get(oldType)?.has(member)) {
            findings.push(`${reference}: old API reference no longer exists in the inventory.`);
        }
        if (target) {
            const [newType, newMember] = splitReference(target);
            if (!newAPI.get(newType)?.has(newMember)) {
                findings.push(`${reference}: mapped target ${target} no longer exists in the public API.`);
            }
        }
        if (decision !== "mapped") {
            const mapping = typeMappings.get(oldType);
            const newTypes = typeof mapping === "string" ? [mapping] : mapping ?? [];
            for (const newType of newTypes) {
                if (newAPI.get(newType)?.has(member)) {
                    findings.push(`${reference}: ${decision} decision has a same-name counterpart ${newType}.${member}.`);
                }
            }
        }
    }
    if (findings.length > 0) {
        throw new Error(
            "Conflicting API decisions in apiDecisions.md; delete the conflicting rows:\n"
                + findings.map(finding => `- ${finding}`).join("\n"),
        );
    }
}

function splitReference(reference: string): [string, string] {
    const separator = reference.lastIndexOf(".");
    return [reference.slice(0, separator), reference.slice(separator + 1)];
}

export function parseAPIDecisions(contents: string): Map<string, APIDecision> {
    const decisions = new Map<string, APIDecision>();
    let inTable = false;
    let needsSeparator = false;
    for (const [index, rawLine] of contents.split(/\r?\n/).entries()) {
        const line = rawLine.trim();
        const fail = (message: string): never => {
            throw new Error(`apiDecisions.md line ${index + 1}: ${message}`);
        };
        if (!inTable) {
            if (/^\|\s*Old API\s*\|\s*Decision\s*\|\s*New API\s*\|\s*Notes\s*\|$/.test(line)) {
                inTable = true;
                needsSeparator = true;
            }
            continue;
        }
        if (!line) continue;
        if (!line.startsWith("|") || !line.endsWith("|")) fail("Expected a table row.");
        const cells = splitCells(line.slice(1, -1)).map(cell => cell.trim());
        if (cells.length !== 4) fail("Expected four cells; escape literal pipes as \\|.");
        if (needsSeparator) {
            if (!cells.every(cell => /^:?-{3,}:?$/.test(cell))) fail("Expected the table separator.");
            needsSeparator = false;
            continue;
        }
        const [oldCell, decision, newCell, notes] = cells;
        const oldAPI = unwrapCode(oldCell);
        const target = unwrapCode(newCell);
        const reference = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+$/;
        if (!reference.test(oldAPI)) fail(`Invalid old API: ${oldCell}`);
        if (target && !reference.test(target)) fail(`Invalid new API: ${newCell}`);
        if (decisions.has(oldAPI)) fail(`Duplicate API decision for ${oldAPI}.`);
        switch (decision) {
            case "mapped":
            case "omitted":
            case "low priority":
                if (decision === "mapped" && !target) fail("A mapped API requires a target.");
                decisions.set(oldAPI, { decision, target, notes });
                break;
            default:
                fail(`Invalid decision: ${decision}`);
        }
    }
    if (!inTable || needsSeparator) throw new Error("Missing API decisions table or separator.");
    return decisions;
}

function unwrapCode(cell: string): string {
    return cell.startsWith("`") && cell.endsWith("`") ? cell.slice(1, -1) : cell;
}

function splitCells(line: string): string[] {
    const cells: string[] = [];
    let cell = "";
    for (let index = 0; index < line.length; index++) {
        const char = line[index];
        if (char === "\\" && (line[index + 1] === "|" || line[index + 1] === "\\")) {
            cell += line[++index];
        }
        else if (char === "|") {
            cells.push(cell);
            cell = "";
        }
        else {
            cell += char;
        }
    }
    cells.push(cell);
    return cells;
}
