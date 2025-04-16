'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { auth, db } from '../utils/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { getDatabase, ref as dbRef, onValue } from 'firebase/database';
import {
  ShoppingBag,
  Search,
  Menu,
  X,
  User,
  LogOut,
  ChevronDown,
  ShoppingCart
} from 'lucide-react';

export default function DashboardLayout({ children }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // Fetch user data from Firestore
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setCurrentUser({
              uid: user.uid,
              email: user.email,
              name: userData.name || userData.displayName || 'User',
              ...userData
            });

            // Fetch cart items count
            const dbRT = getDatabase();
            const cartRef = dbRef(dbRT, `carts/${user.uid}`);
            const unsubscribeCart = onValue(cartRef, (snapshot) => {
              const data = snapshot.val();
              if (data) {
                const count = Object.keys(data).length;
                setCartCount(count);
              } else {
                setCartCount(0);
              }
            });

            setLoading(false);
            return () => unsubscribeCart();
          } else {
            setCurrentUser({
              uid: user.uid,
              email: user.email,
              name: user.displayName || user.email.split('@')[0] || 'User'
            });
            setLoading(false);
          }
        } catch (error) {
          console.error('Error fetching user data:', error);
          setCurrentUser({
            uid: user.uid,
            email: user.email,
            name: user.displayName || user.email.split('@')[0] || 'User'
          });
          setLoading(false);
        }
      } else {
        setCurrentUser(null);
        setLoading(false);
        if (!pathname.includes('/login') && !pathname.includes('/register')) {
          router.push('/login');
        }
      }
    });

    return () => unsubscribe();
  }, [router, pathname]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    setIsMobileMenuOpen(false);
    setIsUserMenuOpen(false);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [pathname]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/dashboard/search?query=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
      setIsMobileMenuOpen(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (searchQuery.trim()) {
        router.push(`/dashboard/search?query=${encodeURIComponent(searchQuery.trim())}`);
        setSearchQuery('');
        setIsMobileMenuOpen(false);
      }
    }
  };

  const toggleUserMenu = () => {
    setIsUserMenuOpen(!isUserMenuOpen);
  };

  const handleLogout = async (e) => {
    e.preventDefault();
    router.push('/dashboard/logout');
  };

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Navigation */}
      <nav
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          isScrolled ? 'bg-gray-900/95 backdrop-blur shadow-lg shadow-black/10' : 'bg-gray-900'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            {/* Logo/Brand */}
            <Link href="/dashboard" className="flex items-center space-x-2 flex-shrink-0">
              <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-600/20">
                <ShoppingBag className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white tracking-tight">BorrowBuddy</span>
            </Link>

            {/* Center Search – Desktop Only */}
            <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-3xl mx-6">
              <div className="relative w-full">
                <div className="flex items-center bg-gray-800/80 hover:bg-gray-800 focus-within:bg-gray-800 rounded-full transition-colors shadow-inner w-full">
                  <div className="pl-4 pr-2 text-gray-400">
                    <Search className="w-5 h-5" />
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Search the world's best products..."
                    className="w-full bg-transparent border-none py-2.5 pr-4 focus:outline-none focus:ring-0 text-gray-200 placeholder:text-gray-400 text-sm"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="pr-3 text-gray-400 hover:text-gray-300"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-full py-1.5 px-4 mr-1 transition-colors text-sm font-medium"
                  >
                    Search
                  </button>
                </div>
              </div>
            </form>

            {/* Desktop Action Icons */}
            <div className="hidden md:flex items-center space-x-3">
              {/* Orders */}
              <Link
                href="/dashboard/orders"
                className="p-2.5 text-gray-300 hover:text-white hover:bg-gray-800/70 rounded-full transition-colors"
              >
                <ShoppingBag className="w-5 h-5" />
              </Link>

              {/* Cart */}
              <Link
                href="/dashboard/cart"
                className="p-2.5 text-gray-300 hover:text-white hover:bg-gray-800/70 rounded-full transition-colors relative"
              >
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute top-0 right-0 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-indigo-600 rounded-full">
                    {cartCount}
                  </span>
                )}
              </Link>
              {/* User Menu */}
              <div className="relative">
                <button
                  onClick={toggleUserMenu}
                  className="flex items-center space-x-2 text-gray-300 hover:text-white px-3 py-1.5 rounded-lg transition-colors hover:bg-gray-800/70"
                >
                  <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center">
                    <User className="w-4 h-4 text-white" />
                  </div>
                  <div className="text-left hidden sm:block">
                    <p className="text-sm font-medium text-white leading-tight">
                      {loading ? 'Loading...' : currentUser ? currentUser.name : 'Guest'}
                    </p>
                    <p className="text-xs text-gray-400">
                      {currentUser ? currentUser.email : 'Sign in'}
                    </p>
                  </div>
                  <ChevronDown className={`w-4 h-4 transition-transform ${isUserMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-gray-800 rounded-lg shadow-lg py-1 z-10 border border-gray-700">
                    <div className="sm:hidden px-4 py-2 border-b border-gray-700">
                      <p className="text-sm font-medium text-white">
                        {loading ? 'Loading...' : currentUser ? currentUser.name : 'Guest'}
                      </p>
                      <p className="text-xs text-gray-400 truncate">
                        {currentUser ? currentUser.email : 'Sign in'}
                      </p>
                    </div>
                    <Link
                      href="/dashboard/profile"
                      className="flex items-center px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
                    >
                      <User className="w-4 h-4 mr-2" />
                      Profile
                    </Link>
                    <Link
                      href="/dashboard/Borrow"
                      className="flex items-center px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
                    >
                      <ShoppingBag className="w-4 h-4 mr-2" />
                      Borrow Requests
                    </Link>
                    <Link
                      href="/dashboard/sell"
                      className="flex items-center px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
                    >
                      <User className="w-4 h-4 mr-2" />
                      Sell Product
                    </Link>
                    <div className="border-t border-gray-700">
                      <button
                        onClick={handleLogout}
                        className="flex items-center px-4 py-2 text-sm text-red-400 hover:bg-gray-700 hover:text-red-300 w-full text-left"
                      >
                        <LogOut className="w-4 h-4 mr-2" />
                        Logout
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile Menu Toggle and Quick Access Icons */}
            <div className="flex items-center md:hidden">
              <div className="relative mr-2">
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(true);
                    setTimeout(() => {
                      const searchInput = document.getElementById('mobile-search');
                      if (searchInput) searchInput.focus();
                    }, 100);
                  }}
                  className="p-2 rounded-full text-gray-300 hover:text-white hover:bg-gray-800/70 transition-colors"
                >
                  <Search className="w-5 h-5" />
                </button>
              </div>
              <Link
                href="/dashboard/orders"
                className="p-2 rounded-full text-gray-300 hover:text-white mr-2 relative"
              >
                <ShoppingBag className="w-5 h-5" />
              </Link>
              <Link
                href="/dashboard/cart"
                className="p-2 rounded-full text-gray-300 hover:text-white mr-2 relative"
              >
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute top-0 right-0 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-indigo-600 rounded-full">
                    {cartCount}
                  </span>
                )}
              </Link>
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-2 rounded-full text-gray-300 hover:text-white hover:bg-gray-800/70"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Enhanced Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden bg-gray-800 shadow-lg overflow-hidden transition-all duration-300 animate-slideDown">
            <div className="p-4 border-b border-gray-700">
              <form onSubmit={handleSearch} className="flex items-center">
                <div className="relative flex-1">
                  <div className="flex items-center bg-gray-700 rounded-lg w-full focus-within:ring-2 focus-within:ring-indigo-500 transition-all">
                    <div className="pl-3 pr-2">
                      <Search className="w-5 h-5 text-gray-400" />
                    </div>
                    <input
                      id="mobile-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder="Search for products..."
                      className="w-full bg-transparent border-none py-3 pr-4 focus:outline-none focus:ring-0 text-gray-200 placeholder:text-gray-400"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="p-1.5 text-gray-400 hover:text-gray-300"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="submit"
                  className="ml-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-white transition-colors font-medium shadow-md"
                >
                  Search
                </button>
              </form>
            </div>

            <div className="border-b border-gray-700">
              <div className="flex items-center space-x-3 p-4">
                <div className="w-12 h-12 bg-indigo-600 rounded-full flex items-center justify-center">
                  <User className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-white font-medium">
                    {loading ? 'Loading...' : currentUser ? currentUser.name : 'Guest'}
                  </p>
                  <p className="text-xs text-gray-400">
                    {currentUser ? currentUser.email : 'Sign in'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <Link
                href="/dashboard"
                className="flex items-center w-full px-3 py-2 text-gray-300 hover:bg-gray-700 hover:text-white rounded-lg transition-colors"
              >
                <ShoppingBag className="w-5 h-5 mr-3" />
                Home
              </Link>
              <Link
                href="/dashboard/orders"
                className="flex items-center w-full px-3 py-2 text-gray-300 hover:bg-gray-700 hover:text-white rounded-lg transition-colors"
              >
                <div className="flex items-center">
                  <ShoppingBag className="w-5 h-5 mr-3" />
                  Orders
                </div>
              </Link>
              <Link
                href="/dashboard/sell"
                className="flex items-center w-full px-3 py-2 text-gray-300 hover:bg-gray-700 hover:text-white rounded-lg transition-colors"
              >
                <User className="w-5 h-5 mr-3" />
                Sell Product
              </Link>
              <Link
                href="/dashboard/profile"
                className="flex items-center w-full px-3 py-2 text-gray-300 hover:bg-gray-700 hover:text-white rounded-lg transition-colors"
              >
                <User className="w-5 h-5 mr-3" />
                Profile
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center w-full px-3 py-2 text-red-400 hover:bg-gray-700 hover:text-red-300 rounded-lg transition-colors text-left"
              >
                <LogOut className="w-5 h-5 mr-3" />
                Logout
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Main Content */}
      <main className="pt-16 pb-8">{children}</main>

      {/* Animation Keyframes */}
      <style jsx global>{`
        @keyframes slideDown {
          from {
            max-height: 0;
            opacity: 0;
          }
          to {
            max-height: 100vh;
            opacity: 1;
          }
        }
        .animate-slideDown {
          animation: slideDown 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}