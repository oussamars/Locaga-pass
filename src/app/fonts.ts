import { Cormorant_Garamond, Manrope } from "next/font/google";

// LOCAGA's website pairing: Cormorant Garamond (display) + Manrope
// (Manrope is the site's fallback for its commercial "Metropolis" font).
export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["600"], // only 600 is used (.font-display); each extra weight is another font download
  variable: "--font-cormorant",
  display: "swap",
});

export const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const fontVariables = `${cormorant.variable} ${manrope.variable}`;
