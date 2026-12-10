import "./globals.css";
import StoreProvider from "@/components/Store";
import Nav from "@/components/Nav";
import { APP_NAME, APP_TAGLINE } from "@/lib/app";

export const metadata = { title: APP_NAME, description: APP_TAGLINE };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en"><body className="bg-cream text-ink min-h-screen">
      <StoreProvider>
        <Nav />
        <main className="mx-auto max-w-5xl px-4 py-6 pb-24 sm:pb-6">{children}</main>
      </StoreProvider>
    </body></html>
  );
}
