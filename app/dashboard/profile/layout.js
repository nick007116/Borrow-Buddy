'use client';

export default function ProfileLayout({ children }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <div className="mb-8 lg:mb-12 max-w-3xl">
        <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-3">
          My Profile
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-400">
          View your profile and listings
        </p>
      </div>
      {children}
    </div>
  );
}