import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono, Lato } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

// Closest open font to Amazon Ember, used for the Amazon.in-styled header.
const lato = Lato({
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  variable: "--font-lato",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Amazon.in | Executive Sales & Profit Dashboard",
  description:
    "Executive dashboard for Amazon India sales, profit, orders, and geographic performance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${jakarta.variable} ${jetbrains.variable} ${lato.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
