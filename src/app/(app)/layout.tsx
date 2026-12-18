import type { Metadata, Viewport } from "next";
import "../globals.css";
import { fontVars } from "../fonts";
import { Header } from "../brand/Header";
import { Intro } from "../brand/Intro";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LanguageSwitch } from "@/i18n/LanguageSwitch";
import { GeorgianModeProvider, GeorgianToggle } from "../GeorgianMode";
import { CommandPalette } from "../shell/CommandPalette";
import { ShellFrame, Toolbar } from "../shell/Toolbar";
import { ThemeScript } from "../theme/ThemeScript";
import { ThemeToggle } from "../theme/ThemeToggle";
import { InstallButton } from "../pwa/InstallButton";
import { SaveMenu } from "../Backup";
import { PwaRegister } from "../pwa/PwaRegister";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL + "/"),
  applicationName: SITE_NAME,
  ...pageMetadata({
    title: `${SITE_NAME} — აპლიკაცია`,
    description: "ინვოისის გენერატორი: შექმენით ინვოისი ერთ წუთში, დაბეჭდეთ ან შეინახეთ PDF-ად. თანხა სიტყვებით, უფასოდ.",
    path: "/app/",
  }),
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#070b16" },
  ],
};

export default function AppRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      // ThemeScript sets the "dark" class before React hydrates
      suppressHydrationWarning
      className={`${fontVars} h-full antialiased`}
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
                {/* shown only when the browser can install the app */}
                <InstallButton />
                {/* Save my work / Open saved file, on every page */}
                <SaveMenu />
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
          <PwaRegister />
        </GeorgianModeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
