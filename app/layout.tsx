import Script from "next/script";
import "./globals.css";
import "./site.css";
export const metadata = {
  icons: { icon: "/brand/at.webp", apple: "/brand/at.webp" },
  title: "Attendance Maxxing",
  description:
    "Plot your week, set your college attendance rules and plan your next break.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head><link rel="preload" href="/assets/bowlby-one-sc-latin-400-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body>
        {children}
        {process.env.VERCEL_ENV === "production" && (
          <Script src="/_vercel/insights/script.js" strategy="afterInteractive" />
        )}
      </body>
    </html>
  );
}
