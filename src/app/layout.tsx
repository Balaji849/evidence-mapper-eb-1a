/* eslint-disable @next/next/no-css-tags, @next/next/no-page-custom-font */
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./utilities.css";

const description =
  "Map achievements to EB-1A evidence criteria and track what proof to collect.";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3000"
  ),
  title: "Evidence Mapper | EB-1A evidence workspace",
  description,
  openGraph: {
    title: "Evidence Mapper",
    description,
    type: "website",
    images: [{ url: "/share.jpg", width: 1440, height: 900, alt: "Evidence Mapper EB-1A workspace" }],
  },
  other: {
    "page-type": "software",
    "site-kind": "software",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f9fa",
};

const HEAD_BOOT_SCRIPT = `
(function () {
  var r = document.documentElement;
  if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    r.classList.add('m-enter');
    setTimeout(function () { r.classList.add('m-safe'); }, 1800);
  }
  r.classList.add('mo-js');
  setTimeout(function () { r.classList.add('mo-safe'); }, 2500);
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-type="software"
      data-radius="soft"
      data-ground="sand"
      data-buttons="tonal"
      data-motion=""
      data-mode="light"
      suppressHydrationWarning
    >
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400..700&family=DM+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <link rel="stylesheet" href="/assets/system.css" />
        <link rel="stylesheet" href="/assets/ui/base.css" />
        <link rel="stylesheet" href="/assets/ui/cards.css" />
        <link rel="stylesheet" href="/assets/ui/window/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/doc/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/checklist/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/files/fragment.css" />
        <link rel="stylesheet" href="/assets/ui/notify/fragment.css" />
        <link rel="stylesheet" href="/assets/motion/motion.css" />
        <link rel="stylesheet" href="/assets/backgrounds/backgrounds.css" />
        <link rel="stylesheet" href="/assets/layout/layout.css" />
        <link rel="stylesheet" href="/assets/icons/icon.css" />
        <link rel="stylesheet" href="/assets/moments/counter-rolls/moment.css" />
        <link rel="modulepreload" href="/assets/moments/moments.js" />
        <link rel="modulepreload" href="/assets/moments/lib.js" />
        <link
          rel="modulepreload"
          href="/assets/moments/counter-rolls/moment.js"
        />
        <script dangerouslySetInnerHTML={{ __html: HEAD_BOOT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
