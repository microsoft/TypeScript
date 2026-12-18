export type PageOptions<
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Data extends Record<string, any>,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Custom extends Record<string, any>,
> = Custom & Partial<Data>;

const after = 1;
