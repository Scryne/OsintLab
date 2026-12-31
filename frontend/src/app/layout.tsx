import type { Metadata, Viewport } from "next";
import { Spline_Sans, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { ToastProvider } from "@/components/ui/toast";

const sans = Spline_Sans({ variable: "--font-spline", subsets: ["latin", "latin-ext"] });
const mono = Spline_Sans_Mono({ variable: "--font-spline-mono", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "OsintLab",
  description: "Tek analistlik, yerelde çalışan istihbarat masası.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#1a525d", colorScheme: "dark", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${sans.variable} ${mono.variable} antialiased`}>
      <body>
        <ToastProvider>
          <AppShell>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}
