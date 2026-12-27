import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AdminNotice from "@/components/AdminNotice";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Timovaaran Hirvosten sukumuseo",
  description:
    "Digitaalinen sukumuseo: Timovaaran Hirvosten suvun henkilöt, kuvat, paikat ja historia.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fi">
      <body className="min-h-screen flex flex-col">
        <a href="#sisalto" className="skip-link">
          Siirry sisältöön
        </a>
        <Suspense fallback={null}>
          <AdminNotice />
        </Suspense>
        <Navbar />
        <main id="sisalto" className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
