import type { Metadata } from "next";
import { Barlow, Inter, IBM_Plex_Mono } from "next/font/google";
import localFont from "next/font/local";
import Link from "next/link";
import { Container, Logo } from "@qebooh/ui";
import { LogoOficial } from "@/components/logo-oficial";
import { Marco } from "@/components/marco";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-qeb-sans",
  display: "swap",
});

// Sistema visual oficial (propuestas y CRM, ver components/marco.tsx): cuerpo
// en Barlow y titulares en RF Dewi Extended, como el manual y qeb.mx. Los
// .woff2 son los mismos de apps/sitio/app/fuentes.
const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-qeb-barlow",
  display: "swap",
});

const display = localFont({
  src: [
    { path: "./fuentes/RFDewiExtended-Regular.woff2", weight: "400" },
    { path: "./fuentes/RFDewiExtended-Bold.woff2", weight: "700" },
    { path: "./fuentes/RFDewiExtended-Ultrabold.woff2", weight: "800" },
  ],
  variable: "--font-qeb-display",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-qeb-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "QEB",
    template: "%s · QEB",
  },
  description:
    "Plataforma de gestión de publicidad exterior: propuestas a cliente y herramientas.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-MX" className={`${sans.variable} ${barlow.variable} ${display.variable} ${mono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <Marco
          encabezado={
            <>
              {/* Barra de marca: la franja morada de la identidad QEB. */}
              <div aria-hidden className="barra-marca h-1 bg-marca-500" />

              <header className="border-b border-borde">
                <Container
                  width="wide"
                  className="flex h-16 items-center justify-between"
                >
                  {/*
                    La raíz significa cosas distintas según el host: en un subdominio
                    es el índice de esa sección, en el dominio principal es el hub.
                    Enlazar a "/" acierta en los dos sin saber dónde está.
                  */}
                  <Link href="/" aria-label="QEB — inicio">
                    <Logo className="logo-texto" />
                    <LogoOficial className="logo-oficial" prioridad />
                  </Link>
                </Container>
              </header>
            </>
          }
          pie={
            <footer className="border-t border-borde py-10">
              <Container
                width="wide"
                className="flex flex-col gap-2 text-sm text-texto-tenue md:flex-row md:items-center md:justify-between"
              >
                <Logo className="logo-texto text-texto" />
                <LogoOficial className="logo-oficial h-7" />
                <p>© {new Date().getFullYear()} QEB</p>
              </Container>
            </footer>
          }
        >
          {children}
        </Marco>
      </body>
    </html>
  );
}
