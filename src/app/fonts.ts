import { Geist, Geist_Mono, Noto_Sans_Georgian } from "next/font/google";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "cyrillic"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap", preload: false });
const notoGeorgian = Noto_Sans_Georgian({
  variable: "--font-noto-georgian",
  subsets: ["georgian", "latin"],
  display: "swap",
});

/** class names that define the font CSS variables on <html> */
export const fontVars = `${geistSans.variable} ${geistMono.variable} ${notoGeorgian.variable}`;
