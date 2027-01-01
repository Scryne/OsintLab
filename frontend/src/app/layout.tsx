import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Onest } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { ToastProvider } from "@/components/ui/toast";

const sans = Onest({ variable: "--font-onest", subsets: ["latin", "latin-ext"] });
const mono = JetBrains_Mono({ variable: "--font-makine", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "OsintLab",
  description: "Tek analistlik, yerelde çalışan istihbarat masası.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0d0c10", colorScheme: "dark", viewportFit: "cover" };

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
