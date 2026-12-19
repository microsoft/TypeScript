currentDirectory::/home/src/workspaces/project/pkg
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/pkg/file.ts] *new* 
export const a = 1;
//// [/home/src/workspaces/project/pkg/tsconfig.json] *new* 
{
    "extends": "../tsconfig.base.json"
}
//// [/home/src/workspaces/project/tsconfig.base.json] *new* 
{
    "compilerOptions": {
        "paths": {
            "@/*": ["./src/*"]
        }
    }
}

tsc -p tsconfig.json --showConfig
ExitStatus:: Success
Output::
{
    "compilerOptions": {
        "paths": {
            "@/*": [
                "../src/*"
            ]
        }
    },
    "files": [
        "./file.ts"
    ]
}
