currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/file.ts] *new* 
export const a = 1;
//// [/home/src/workspaces/project/this-path-should-be-in-config/bar.ts] *new* 
export const bar = 1;
//// [/home/src/workspaces/project/this-path-should-be-in-config/tsconfig.json] *new* 
{
    "compilerOptions": {
        "paths": {
            "foo": ["./bar"],
            "@lib/*": ["./lib/*"],
            "dot/*": ["./.*"],
            "doubleDot/*": ["./..*"],
            "same/*": ["../*"],
            "sameDirectory": ["../"]
        }
    }
}
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "extends": "./this-path-should-be-in-config/tsconfig.json"
}

tsc -p tsconfig.json --showConfig
ExitStatus:: Success
Output::
{
    "compilerOptions": {
        "paths": {
            "foo": [
                "./this-path-should-be-in-config/bar"
            ],
            "@lib/*": [
                "./this-path-should-be-in-config/lib/*"
            ],
            "dot/*": [
                "./this-path-should-be-in-config/.*"
            ],
            "doubleDot/*": [
                "./this-path-should-be-in-config/..*"
            ],
            "same/*": [
                "./*"
            ],
            "sameDirectory": [
                "./"
            ]
        }
    },
    "files": [
        "./file.ts",
        "./this-path-should-be-in-config/bar.ts"
    ]
}
