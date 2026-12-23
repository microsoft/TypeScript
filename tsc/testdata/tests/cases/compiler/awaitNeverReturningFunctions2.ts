// @target: esnext
// @module: esnext
// @strict: true
// @allowUnreachableCode: false
// @noEmit: true

// Awaited calls to functions that aren't declared to return a promise of never resolve no types during
// control flow analysis, so none of these are circular.

export type Profile = Awaited<ReturnType<typeof loadProfile>>;

declare const db: {
    get(id: string): Promise<{ id: string; name: string }>;
};

async function cacheProfile(profile: Profile): Promise<Profile> {
    return profile;
}

export async function loadProfile(id: string) {
    const profile = await db.get(id);
    await cacheProfile(profile);
    return profile;
}

type Constructor<T = {}> = new (...args: any[]) => T;

function Timestamped<TBase extends Constructor>(base: TBase) {
    return class extends base {
        at = Date.now();
    };
}

class Entity {
    id = 0;
}

declare function loadUser(): Promise<User>;

const TimestampedEntity = Timestamped(Entity);
await loadUser();

export class User extends TimestampedEntity {}

interface Query {
    then(column: string): void;
}

declare function run(): Promise<number> | Query;

export async function poll() {
    let x: string | number = "start";
    while (true) {
        x;
        await run();  // Error, as Query isn't a valid promise
        x = 1;
    }
}

type Repeat<N extends number, A extends unknown[] = []> = A["length"] extends N ? A : Repeat<N, [...A, 0]>;

interface Deep<N extends number> {
    then(onfulfilled: (value: Repeat<N>) => void): void;
}

declare function load(key: string): Deep<2000>;
declare function load(key: number): Promise<void>;

export async function loadAll(x: string | undefined) {
    await load(1);
    if (x) {
        x.length;
    }
}

declare function makeCache<T>(): (value: T) => Promise<void>;

export type Settings = Awaited<ReturnType<typeof loadSettings>>;

const cacheSettings = makeCache<Settings>();

export async function loadSettings(id: string) {
    const settings = await db.get(id);
    (await cacheSettings(settings), 0);
    return settings;
}

export type Order = Awaited<ReturnType<typeof loadOrder>>;

declare const saveOrder: ((order: Order) => Promise<void>) | ((order: Order) => Promise<boolean>);
declare const logOrder: ((order: Order) => Promise<void>) & ((order: Order) => Promise<boolean>);

export async function loadOrder(id: string) {
    const order = await db.get(id);
    await saveOrder(order);
    await logOrder(order);
    return order;
}

declare const failOrRetry: (() => Promise<never>) | typeof retry;

export async function retry() {
    let attempts: string | number = 0;
    await failOrRetry();
    return attempts;
}

declare function failAsync(): Promise<never>;
declare function after(): void;

class C {
    static {
        await failAsync();  // Error
        after();
        const o = { p: (await failAsync(), 0) };  // Error
        after();
    }
}

function sync(): number {  // Error
    await failAsync();  // Error
}

await failAsync();
after();  // Unreachable
