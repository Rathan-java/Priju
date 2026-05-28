import './globals.css';

export const metadata = {
  title: 'Priju Fancy — New Arrivals',
  description: 'The latest arrivals at Priju Fancy.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <header className="bg-priju-600 text-white">
          <div className="mx-auto max-w-6xl px-4 py-5 flex items-center justify-between">
            <a href="/" className="text-2xl font-bold tracking-wide">
              Priju Fancy
            </a>
            <a
              href="/admin"
              className="text-sm opacity-80 hover:opacity-100 underline-offset-4 hover:underline"
            >
              Admin
            </a>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="mt-16 py-6 text-center text-sm text-priju-700/70">
          © Priju Fancy
        </footer>
      </body>
    </html>
  );
}
