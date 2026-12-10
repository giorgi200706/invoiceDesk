import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "./brand/Header";
import { Intro } from "./brand/Intro";
import { LanguageProvider } from "../i18n/LanguageProvider";
import { LanguageSwitch } from "../i18n/LanguageSwitch";
import { GeorgianModeProvider, GeorgianToggle } from "./GeorgianMode";
import { CommandPalette } from "./shell/CommandPalette";
import { ShellFrame, Toolbar } from "./shell/Toolbar";
import { ThemeScript } from "./theme/ThemeScript";
import { ThemeToggle } from "./theme/ThemeToggle";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Kvitari · ინვოისი ერთ წუთში",
  description: "Kvitari: ინვოისი ერთ წუთში. Print or PDF, amounts in Georgian words.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ka"
      // ThemeScript sets the "dark" class before React hydrates
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full flex flex-col">
        <LanguageProvider>
        <GeorgianModeProvider>
          <Intro />
          <Header
            actions={
              <>
                {/* UI language (ka / en / ru) */}
                <LanguageSwitch />
                {/* Georgian typing for every text field on every page: a different thing from the language */}
                <GeorgianToggle />
                <ThemeToggle />
              </>
            }
          />
          <Toolbar />
          <CommandPalette />
          <ShellFrame>{children}</ShellFrame>
        </GeorgianModeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
