'use client';
import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800">
      <nav className="backdrop-blur-md bg-gray-900/50 sticky top-0 z-50 border-b border-gray-700/50 rounded-b-lg shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            {/* Brand Name */}
            <div className="flex-shrink-0">
              <span className="text-xl sm:text-2xl md:text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 text-transparent bg-clip-text hover:scale-105 transition-transform duration-300 ease-in-out">
                BorrowBuddy
              </span>
            </div>

            {/* Login Button */}
            <div className="flex items-center">
              <Link
                href="/login"
                className="group relative inline-flex items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 p-0.5 text-sm font-medium text-gray-100 hover:text-white"
              >
                <span className="relative flex items-center gap-2 rounded-md bg-gray-900 px-4 py-2 transition-all duration-300 ease-out group-hover:bg-opacity-0">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
                    />
                  </svg>
                  <span className="hidden sm:inline">Login</span>
                </span>
              </Link>
            </div>
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16 xl:max-w-screen-xl 2xl:max-w-screen-2xl">
        <div className="text-center mb-12 sm:mb-16 lg:mb-20 pb-6 sm:pb-8 lg:pb-10">
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold mb-12 sm:mb-10 bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 text-transparent bg-clip-text leading-[1.2] sm:leading-[1.15] tracking-tight">
            The Campus Collective
          </h1>
          <p className="text-lg sm:text-xl text-gray-300 max-w-3xl mx-auto leading-relaxed px-4">
            Borrow and lend essential items within your campus community. Save
            money, share resources, and contribute to a sustainable future.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 mb-12 sm:mb-16 lg:mb-20">
          <FeatureCard
            title="Easy Sharing"
            description="List and borrow items with just a few clicks. Real-time availability tracking keeps everyone informed."
            icon="🔄"
          />
          <FeatureCard
            title="Smart Reminders"
            description="Never forget to return items with our automated reminder system and tracking."
            icon="⏰"
          />
          <FeatureCard
            title="Trust & Safety"
            description="Built-in rating system and secure authentication keeps the community safe and reliable."
            icon="🛡️"
          />
        </div>

        <div className="text-center bg-gradient-to-r from-indigo-900/50 to-purple-900/50 rounded-2xl p-8 sm:p-12">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-6 sm:mb-8 text-gray-100">
            Ready to start sharing?
          </h2>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-base sm:text-lg font-semibold text-white bg-gradient-to-r from-indigo-500 to-purple-500 rounded-lg hover:from-indigo-600 hover:to-purple-600 transition-all duration-300 transform hover:scale-105 hover:shadow-xl"
          >
            Join BorrowBuddy Now
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
        </div>
      </main>

      <footer className="border-t border-gray-700 mt-16 sm:mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="text-center text-gray-400">
            <p>© {new Date().getFullYear()} BorrowBuddy. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ title, description, icon }) {
  return (
    <div className="group p-6 sm:p-8 rounded-xl bg-gray-800/50 border border-gray-700 hover:bg-gray-800/70 transition-all duration-300 transform hover:scale-[1.02] hover:shadow-xl">
      <div className="text-4xl sm:text-5xl mb-4 sm:mb-6 transform transition-transform group-hover:scale-110">
        {icon}
      </div>
      <h3 className="text-lg sm:text-xl font-semibold mb-3 sm:mb-4 text-gray-100">
        {title}
      </h3>
      <p className="text-gray-300 leading-relaxed text-sm sm:text-base">
        {description}
      </p>
    </div>
  );
}