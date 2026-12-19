import "./globals.css";
export const metadata = {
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
