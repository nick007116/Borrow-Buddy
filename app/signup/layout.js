export default function SignUpLayout({ children }) {
    return (
      <div className="min-h-screen relative bg-gradient-to-br from-gray-900 to-gray-800 overflow-hidden">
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
  
        {/* Subtle Grid Pattern Overlay */}
        <div
          className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[length:14px_24px]"
          style={{ maskImage: 'radial-gradient(circle, white, transparent)' }}
        />
      </div>
    );
  }