currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/a.ts] *new* 
export const a = 1;
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "compilerOptions": {
        "strict": "yes"
    }
}

tsc -p tsconfig.json --showConfig
ExitStatus:: DiagnosticsPresent_OutputsSkipped
Output::
[96mtsconfig.json[0m:[93m3[0m:[93m19[0m - [91merror[0m[90m TS5024: [0mCompiler option 'strict' requires a value of type boolean.

[7m3[0m         "strict": "yes"
[7m [0m [91m                  ~~~~~[0m


