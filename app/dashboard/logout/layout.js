export default function LogoutLayout({ children }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800 overflow-hidden">
      {/* Animated Gradient Orbs */}
      <div
        className="absolute top-0 left-0 w-[500px] h-[500px] bg-gradient-to-r from-purple-500/20 to-indigo-500/20 rounded-full blur-3xl animate-pulse"
        style={{ animation: 'pulse 8s infinite' }}
      />
      <div
        className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-gradient-to-l from-purple-500/20 to-indigo-500/20 rounded-full blur-3xl animate-pulse"
        style={{ animation: 'pulse 8s infinite reverse' }}
      />

      {/* Glassmorphism Overlay */}
      <div className="absolute inset-0 backdrop-blur-[120px]" />

      {/* Main Content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
}