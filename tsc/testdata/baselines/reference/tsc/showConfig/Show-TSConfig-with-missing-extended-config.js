currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/a.ts] *new* 
export const a = 1;
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "extends": "./missing.json",
    "compilerOptions": {
        "strict": true
    }
}

tsc -p tsconfig.json --showConfig
ExitStatus:: DiagnosticsPresent_OutputsSkipped
Output::
[91merror[0m[90m TS5083: [0mCannot read file '/home/src/workspaces/project/missing.json'.

