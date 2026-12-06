// Approved direction: "Coastal" (option B "Night" was dropped in M1, see DESIGN.md).
export const themes = {
  coastal: { label: "Coastal", description: "LOCAGA's own brand: paper, navy, gold, sunset accent; Cormorant Garamond + Manrope." },
} as const;

export type ThemeName = keyof typeof themes;

export function isThemeName(value: string): value is ThemeName {
  return Object.hasOwn(themes, value);
}
