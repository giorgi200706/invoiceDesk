import type { Metadata, Viewport } from "next";
import "../globals.css";
import { fontVars } from "../fonts";
import { Header } from "../brand/Header";
import { Intro } from "../brand/Intro";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LanguageSwitch } from "@/i18n/LanguageSwitch";
import { GeorgianModeProvider, GeorgianToggle } from "../GeorgianMode";
import { DataNotices } from "../shell/DataNotices";
import { CommandPalette } from "../shell/CommandPalette";
import { ShellFrame, Toolbar } from "../shell/Toolbar";
import { ThemeScript } from "../theme/ThemeScript";
import { Csp } from "../Csp";
import { SkipLink } from "../shell/SkipLink";
import { ThemeToggle } from "../theme/ThemeToggle";
import { InstallButton } from "../pwa/InstallButton";
import { SaveMenu } from "../Backup";
import { AccountMenu } from "../account/AccountMenu";
import { PwaRegister } from "../pwa/PwaRegister";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL + "/"),
  applicationName: SITE_NAME,
  ...pageMetadata({
    // The page sets a per-tab title in the UI language on the client (InvoiceApp); this is the static fallback.
    title: `${SITE_NAME} — App`,
    description: "Invoice generator: create an invoice in a minute, then print it or save it as a PDF. Amount in words (Georgian), free.",
    path: "/app/",
    locale: "en",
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
        <Csp signIn />
        <ThemeScript />
      </head>
      <body className="min-h-full flex flex-col">
        <LanguageProvider>
        <GeorgianModeProvider>
          <SkipLink />
          <Intro />
          <Header
            actions={
              <>
                {/* shown only when the browser can install the app */}
                <InstallButton />
                {/* Save my work / Open saved file, on every page */}
                <SaveMenu />
                {/* optional Google sign-in */}
                <AccountMenu />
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
          <ShellFrame>
            <DataNotices />
            {children}
          </ShellFrame>
          <PwaRegister />
        </GeorgianModeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
