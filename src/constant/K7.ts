/** IDS */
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
/** IDS */
export const k7ScreenColors: { type: K7ColorStrict; color: string }[] = [
    { type: 'red', color: '#FF3E3E' },
    { type: 'green', color: '#8EFF77' },
    { type: 'blue', color: '#5BDBFF' },
];

export type K7Color = (typeof K7)[number] | "all";
export type K7ColorStrict = (typeof K7)[number];