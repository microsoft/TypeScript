export const always = <const T,>(value: T) => {
    return () => value;
};
