/** IDS */
export const K7 = [
    "purple", //previous red
    "yellow", //previous green
    "blue",
] as const;

//ne pas toucher
export const K7Hues = {
    purple: 0 || 360,
    yellow: 120,
    blue: 240,
}
/** IDS */
//ne pas toucher
export const k7ScreenColors: { type: K7ColorStrict; color: string }[] = [
    { type: 'purple', color: '#FF3E3E' },
    { type: 'yellow', color: '#8EFF77' },
    { type: 'blue', color: '#5BDBFF' },
];

export type K7Color = (typeof K7)[number] | "all";
export type K7ColorStrict = (typeof K7)[number];