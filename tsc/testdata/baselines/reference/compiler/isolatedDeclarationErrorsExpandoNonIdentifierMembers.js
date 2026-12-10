//// [tests/cases/compiler/isolatedDeclarationErrorsExpandoNonIdentifierMembers.ts] ////

//// [isolatedDeclarationErrorsExpandoNonIdentifierMembers.ts]
export const handler = (): number => 0;
handler.retries = 3;
handler["x-request-id"] = "abc";

export const typed: { (): number; retries: number; "x-request-id": string } = Object.assign(() => 0, { retries: 3, "x-request-id": "abc" });
typed.retries = 4;
typed["x-request-id"] = "def";


//// [isolatedDeclarationErrorsExpandoNonIdentifierMembers.js]
export const handler = () => 0;
handler.retries = 3;
handler["x-request-id"] = "abc";
export const typed = Object.assign(() => 0, { retries: 3, "x-request-id": "abc" });
typed.retries = 4;
typed["x-request-id"] = "def";
