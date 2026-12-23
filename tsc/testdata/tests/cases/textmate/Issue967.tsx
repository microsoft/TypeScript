type GenericType<T> = boolean;

const testGeneric = <T = void,>(): GenericType<T> => {
    return true;
};

const Component = <T = undefined>(props: T) => <p>content</p>;
