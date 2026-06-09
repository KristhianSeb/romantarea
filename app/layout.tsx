import React from 'react';
import './style.css';

export const metadata = {
  title: 'EPE.ai',
  description: 'Ecosistema de productividad inteligente',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="bg-slate-950 text-slate-200 antialiased">
        {children}
      </body>
    </html>
  );
}