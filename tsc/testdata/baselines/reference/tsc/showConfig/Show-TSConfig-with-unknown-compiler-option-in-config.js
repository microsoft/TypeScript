currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/a.ts] *new* 
export const a = 1;
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "compilerOptions": {
        "strict": true,
        "nonsense": true
    }
}

tsc -p tsconfig.json --showConfig
ExitStatus:: DiagnosticsPresent_OutputsSkipped
Output::
[96mtsconfig.json[0m:[93m4[0m:[93m9[0m - [91merror[0m[90m TS5023: [0mUnknown compiler option 'nonsense'.

[7m4[0m         "nonsense": true
[7m [0m [91m        ~~~~~~~~~~[0m


