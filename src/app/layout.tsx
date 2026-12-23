import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Navbar from "@/components/Navbar";
import { getViewer } from "@/lib/auth";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "CoachConnect",
    template: "%s · CoachConnect",
  },
  description:
    "CoachConnect connects athletes with coaches: browse coaches, subscribe to training plans, and log every superset, weight and rep.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/* Not awaited: the page shell must not wait for the session. */}
        <Navbar viewer={getViewer()} />
        {children}
      </body>
    </html>
  );
}
