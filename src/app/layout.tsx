import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fieldwork | Work Orders',
  description: 'Multi-company work order management',
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang='en'>
      <body>{children}</body>
    </html>
  );
}
