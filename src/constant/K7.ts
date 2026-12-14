export const K7 = [
    "red",
    "green",
    "blue",
] as const;

export type K7Color = (typeof K7)[number] | "all";