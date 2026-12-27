currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/a.ts] *new* 
export const a = 1;
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "compilerOptions": {
        "module": "zzz"
    }
}

tsc -p tsconfig.json --showConfig
ExitStatus:: DiagnosticsPresent_OutputsSkipped
Output::
[96mtsconfig.json[0m:[93m3[0m:[93m19[0m - [91merror[0m[90m TS6046: [0mArgument for '--module' option must be: 'commonjs', 'es6', 'es2015', 'es2020', 'es2022', 'esnext', 'node16', 'node18', 'node20', 'nodenext', 'preserve'.

[7m3[0m         "module": "zzz"
[7m [0m [91m                  ~~~~~[0m


