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
export const k7ScreenColors: [K7Color, string][] = [
  ['red', "#FF3E3E"],
  ['green', "#8EFF77"],
  ['blue', "#5BDBFF"],
] as const;

export type K7Color = (typeof K7)[number] | "all";
export type K7ColorStrict = (typeof K7)[number];