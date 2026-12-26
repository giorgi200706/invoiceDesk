import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { SignIn } from "./SignIn";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Sign in | Invoice Desk",
    description: "Sign in or sign up with Google or your e-mail to keep your invoices in your account. Optional and free.",
    path: "/signin/",
    locale: "en",
  }),
  robots: { index: false },
};

export default function SignInPage() {
  return <SignIn />;
}
