export const K7 = [
    "red",
    "green",
    "blue",
] as const;

export const K7Hues = {
    red: 0 || 360,
    green: 120,
    blue: 240,
}

export type K7Color = (typeof K7)[number] | "all";
export type K7ColorStrict = (typeof K7)[number];