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
      <body>{children}</body>
    </html>
  );
}
