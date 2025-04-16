'use client';

export default function SearchLayout({ children }) {
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <main className="p-4">
        {children}
      </main>
    </div>
  );
}