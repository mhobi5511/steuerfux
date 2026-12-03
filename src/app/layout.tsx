import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { appName } from "@/lib/constants";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { themeStorageKey } from "@/lib/theme";
import { PwaProvider } from "@/components/pwa/pwa-provider";

export const metadata: Metadata = {
  title: { default: appName, template: "%s – Steuerfux" },
  description: "Private, geschützte Buchhaltungs-App für ein Kleingewerbe mit EÜR-Fokus.",
  applicationName: "Steuerfux",
  appleWebApp: { capable: true, title: "Steuerfux", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false }
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0f172a" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var key = ${JSON.stringify(themeStorageKey)};
                  var mode = localStorage.getItem(key) || "system";
                  var isDark = mode === "dunkel" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
                  document.documentElement.classList.toggle("dark", isDark);
                  document.documentElement.dataset.themeMode = mode;
                } catch (error) {}
              })();
            `
          }}
        />
        <ThemeProvider><PwaProvider />{children}</ThemeProvider>
      </body>
    </html>
  );
}
