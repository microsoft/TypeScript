currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/a.ts] *new* 
export const a = 1;
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "contentMappers": [{ "package": "some-mapper" }]
}

tsc -p tsconfig.json --showConfig
ExitStatus:: Success
Output::
{
    "compilerOptions": {},
    "files": [
        "./a.ts"
    ]
}
