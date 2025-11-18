import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Gappy Admin - Analytics Dashboard',
  description: 'Analytics and insights for Gappy platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen bg-gray-50">
          {/* Navigation */}
          <nav className="bg-white shadow-sm border-b border-gray-200">
            <div className="container mx-auto px-4 py-4">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900">Gappy Admin</h1>
                <div className="flex gap-6">
                  <a
                    href="/"
                    className="text-gray-600 hover:text-gray-900 font-medium"
                  >
                    Dashboard
                  </a>
                  <a
                    href="/analytics/gap-time"
                    className="text-gray-600 hover:text-gray-900 font-medium"
                  >
                    Gap-time Analytics
                  </a>
                </div>
              </div>
            </div>
          </nav>

          {/* Main content */}
          <main className="container mx-auto px-4 py-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
