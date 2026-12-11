currentDirectory::/home/src/workspaces/project/foo
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/foo/a.ts] *new* 
export const a = 1;
//// [/home/src/workspaces/project/foo/tsconfig.json] *new* 
{
    "extends": ".."
}
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{}

tsc -p tsconfig.json --showConfig
ExitStatus:: DiagnosticsPresent_OutputsSkipped
Output::
[96mtsconfig.json[0m:[93m2[0m:[93m16[0m - [91merror[0m[90m TS6053: [0mFile '..' not found.

[7m2[0m     "extends": ".."
[7m [0m [91m               ~~~~[0m


