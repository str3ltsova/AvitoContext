import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Авито Контекст — сделка",
  description: "Договор, переезд, приёмка и паспорт дома для арендатора.",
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
