import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Авито Контекст — аренда без рутины",
  description: "Договор, переезд и приёмка квартиры в одном сервисе.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
