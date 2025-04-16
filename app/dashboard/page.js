'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Laptop,
  Shirt,
  Home,
  Check,
  Loader2,
  Smartphone,
  Headphones,
  Watch,
  Camera,
  Star,
  ArrowRight,
  Sparkles,
  TrendingUp,
  ArrowRightCircle,
  AlertCircle,
  ShoppingBag
} from 'lucide-react';
import { auth, db } from '../utils/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  query,
  where,
  getDocs
} from 'firebase/firestore';
import { getDatabase, ref as dbRef, set, get } from 'firebase/database';
import { useRouter, usePathname } from 'next/navigation';
import heroImage from './assets/hero.jpg';

const categories = [
  {
    id: 1,
    name: 'Electronics',
    icon: <Smartphone className="w-8 h-8 text-white" />,
    secondaryIcon: <Laptop className="w-6 h-6 text-white/60 absolute -bottom-1 -right-1" />,
    description: 'Gadgets and smart devices',
    gradient: 'from-blue-600 via-blue-500 to-indigo-600',
    bgAccent: 'bg-blue-500/20'
  },
  {
    id: 2,
    name: 'Fashion',
    icon: <Shirt className="w-8 h-8 text-white" />,
    secondaryIcon: <Watch className="w-6 h-6 text-white/60 absolute -bottom-1 -right-1" />,
    description: 'Clothing and accessories',
    gradient: 'from-pink-600 via-pink-500 to-rose-600',
    bgAccent: 'bg-pink-500/20'
  },
  {
    id: 3,
    name: 'Home & Living',
    icon: <Home className="w-8 h-8 text-white" />,
    description: 'Furniture and decor items',
    gradient: 'from-emerald-600 via-emerald-500 to-teal-600',
    bgAccent: 'bg-emerald-500/20'
  },
  {
    id: 4,
    name: 'Photography',
    icon: <Camera className="w-8 h-8 text-white" />,
    description: 'Cameras and equipment',
    gradient: 'from-violet-600 via-violet-500 to-purple-600',
    bgAccent: 'bg-violet-500/20'
  }
];

export default function Dashboard() {
  const router = useRouter();
  const [firebaseProducts, setFirebaseProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [cartItems, setCartItems] = useState([]);
  const [loadingStates, setLoadingStates] = useState({});
  const [soldOutProducts, setSoldOutProducts] = useState([]);
  const svgContainerRef = useRef(null);
  const [particlesLoaded, setParticlesLoaded] = useState(false);

  // View all products navigation with optional category filter
  const handleViewAll = (category = '') => {
    if (category) {
      // Check if category is a string before calling toLowerCase()
      const categoryLower = typeof category === 'string' ? category.toLowerCase() : '';
      router.push(`/dashboard/products?category=${categoryLower}`);
    } else {
      router.push('/dashboard/products');
    }
  };

  const handleAddToCart = async (product) => {
    const user = auth.currentUser;
    if (!user) return;

    const dbRT = getDatabase();
    const cartItemRef = dbRef(dbRT, `carts/${user.uid}/${product.id}`);
    const snapshot = await get(cartItemRef);

    // If item exists, show go to cart button
    if (snapshot.exists()) {
      setLoadingStates(prev => ({ ...prev, [product.id]: 'go-to-cart' }));
      return;
    }

    setLoadingStates(prev => ({ ...prev, [product.id]: true }));

    try {
      await new Promise(resolve => setTimeout(resolve, 800));
      await set(cartItemRef, {
        userId: user.uid,
        productId: product.id,
        productName: product.name,
        price: product.price,
        quantity: product.quantity
      });
      setCartItems(prev => [...prev, product]);
      setLoadingStates(prev => ({ ...prev, [product.id]: 'added' }));

      // Change to 'go-to-cart' after 2 seconds
      setTimeout(() => {
        setLoadingStates(prev => ({ ...prev, [product.id]: 'go-to-cart' }));
      }, 2000);
    } catch (error) {
      console.error('Error adding to cart:', error);
      setLoadingStates(prev => ({ ...prev, [product.id]: false }));
    }
  };

  // Handle cart navigation with Next router
  const handleGoToCart = () => {
    router.push('/dashboard/cart');
  };

  const getProductTag = (product) => {
    if (product.quantity > 10) {
      return {
        text: 'Trending',
        icon: <Sparkles className="w-3.5 h-3.5 mr-1 text-yellow-300" />,
        className: "bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-3 py-1.5 rounded-full flex items-center text-sm font-medium shadow-lg shadow-indigo-500/30"
      };
    }
    return null;
  };

  // Generate particles on client-side only to avoid hydration errors
  useEffect(() => {
    if (svgContainerRef.current && !particlesLoaded) {
      try {
        const particlesGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
        particlesGroup.setAttribute("class", "particles");

        // Create 20 particles
        for (let i = 0; i < 20; i++) {
          const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          
          // Set fixed attributes to avoid hydration issues
          const x = Math.floor(100 + i * 40);
          const y = Math.floor(100 + i * 30);
          const radius = 2 + (i % 5);
          const duration = 3 + (i % 5);
          
          circle.setAttribute("cx", x);
          circle.setAttribute("cy", y);
          circle.setAttribute("r", radius);
          circle.setAttribute("fill", "rgba(255,255,255,0.3)");
          
          const animate = document.createElementNS("http://www.w3.org/2000/svg", "animate");
          animate.setAttribute("attributeName", "opacity");
          animate.setAttribute("values", "0.3;0.8;0.3");
          animate.setAttribute("dur", `${duration}s`);
          animate.setAttribute("repeatCount", "indefinite");
          
          circle.appendChild(animate);
          particlesGroup.appendChild(circle);
        }

        // Append to the SVG
        svgContainerRef.current.appendChild(particlesGroup);
        setParticlesLoaded(true);
      } catch (error) {
        console.error("Error generating particles:", error);
      }
    }
  }, [particlesLoaded]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        let productsQuery;
        if (user) {
          // Exclude the products created by the current user
          productsQuery = query(
            collection(db, 'products'),
            where('sellerId', '!=', user.uid)
          );
          // Also load cart items for the current user from Realtime Database
          const dbRT = getDatabase();
          const cartRef = dbRef(dbRT, `carts/${user.uid}`);
          const cartSnapshot = await get(cartRef);
          if (cartSnapshot.exists()) {
            const cartData = cartSnapshot.val();
            Object.keys(cartData).forEach((productId) => {
              // Set to 'go-to-cart' instead of 'added'
              setLoadingStates(prev => ({ ...prev, [productId]: 'go-to-cart' }));
            });
          }
        } else {
          productsQuery = query(collection(db, 'products'));
        }
        const productsSnapshot = await getDocs(productsQuery);
        const productsData = productsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        // Separate products with quantity 0 (sold out)
        const available = [];
        const soldOut = [];

        productsData.forEach(product => {
          if (product.quantity <= 0) {
            soldOut.push(product);
          } else {
            available.push(product);
          }
        });

        setFirebaseProducts(available);
        setSoldOutProducts(soldOut);
      } catch (error) {
        console.error('Error fetching products:', error);
      } finally {
        setLoadingProducts(false);
      }
    });
    return () => unsubscribe();
  }, []);

  return (
    <div className="space-y-12 bg-gray-900 text-white">
      {/* Hero Section */}
      <section className="relative h-[80vh] md:h-[95vh] overflow-hidden rounded-2xl shadow-xl mx-4 sm:mx-6">
        {/* Vector background with gradients */}
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-900 via-purple-900 to-gray-900">
          {/* Animated vector shapes */}
          <div className="absolute inset-0 opacity-20">
            <svg 
              className="w-full h-full" 
              viewBox="0 0 1000 1000" 
              xmlns="http://www.w3.org/2000/svg" 
              preserveAspectRatio="none"
              ref={svgContainerRef}
            >
              <defs>
                <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity="0.8"/>
                  <stop offset="100%" stopColor="#a855f7" stopOpacity="0.8"/>
                </linearGradient>
                <linearGradient id="grad2" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8"/>
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.8"/>
                </linearGradient>
              </defs>
              <path d="M0,0 L1000,0 L1000,1000 L0,1000 Z" fill="url(#grad1)" opacity="0.4">
                <animate attributeName="d" 
                  values="M0,0 L1000,0 L1000,1000 L0,1000 Z;
                        M0,0 L1000,0 L950,1000 L50,1000 Z;
                        M0,0 L1000,0 L1000,1000 L0,1000 Z" 
                  dur="20s" repeatCount="indefinite" />
              </path>
              <path d="M100,100 C300,50 700,150 900,100 L900,900 C700,850 300,950 100,900 Z" fill="url(#grad2)" opacity="0.3">
                <animate attributeName="d" 
                  values="M100,100 C300,50 700,150 900,100 L900,900 C700,850 300,950 100,900 Z;
                        M150,50 C350,100 650,100 850,50 L850,950 C650,900 350,900 150,950 Z;
                        M100,100 C300,50 700,150 900,100 L900,900 C700,850 300,950 100,900 Z" 
                  dur="25s" repeatCount="indefinite" />
              </path>
              <circle cx="500" cy="500" r="300" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="2">
                <animate attributeName="r" values="300;350;300" dur="10s" repeatCount="indefinite" />
              </circle>
              <circle cx="500" cy="500" r="200" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="3">
                <animate attributeName="r" values="200;250;200" dur="15s" repeatCount="indefinite" />
              </circle>
              {/* Client-side particles will be inserted by useEffect */}
            </svg>
          </div>
          
          {/* Glowing effect */}
          <div className="absolute top-1/4 left-1/4 w-1/2 h-1/2 bg-indigo-500 rounded-full filter blur-[100px] opacity-20"></div>
          <div className="absolute top-1/3 right-1/3 w-1/3 h-1/3 bg-purple-500 rounded-full filter blur-[100px] opacity-15"></div>
        </div>
        
        {/* Content overlay */}
        <div className="absolute inset-0 backdrop-blur-[1px]"></div>
        
        {/* Text content */}
        <div className="absolute inset-0 flex flex-col justify-center items-center px-4 text-center z-10">
          <div className="space-y-6 max-w-3xl">
            <span className="px-4 py-1.5 rounded-full bg-white/10 text-white text-sm font-medium backdrop-blur-sm inline-flex items-center">
              <span className="w-2 h-2 bg-indigo-400 rounded-full mr-2 animate-pulse"></span>
              Smart Rentals for Modern Living
            </span>
            <h1 className="text-4xl md:text-6xl font-bold text-white drop-shadow-xl bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-300">
              Welcome to BorrowBuddy
            </h1>
            <p className="mt-4 text-xl md:text-2xl text-gray-200 drop-shadow-md">
              Discover the best products, curated just for you.
            </p>
            <button
              onClick={() => handleViewAll()}
              className="mt-8 px-8 py-4 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-full hover:from-indigo-700 hover:to-indigo-800 transition-all transform hover:scale-105 shadow-lg shadow-indigo-500/30 flex items-center justify-center mx-auto"
            >
              <span>Shop Now</span>
              <ArrowRight className="w-5 h-5 ml-2" />
            </button>
          </div>
        </div>
      </section>
      
      {/* Featured Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-100">
            Featured Categories
          </h2>
          <button
            onClick={() => handleViewAll()}
            className="flex items-center text-indigo-400 hover:text-indigo-300 mt-4 md:mt-0"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4 ml-2" />
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((category) => (
            <div
              key={category.id}
              className="group cursor-pointer"
              onClick={() => handleViewAll(category.name)}
            >
              <div className={`relative h-full rounded-2xl shadow-lg ${category.bgAccent} overflow-hidden transform transition-transform duration-300 group-hover:scale-105`}>
                {/* Gradient Background */}
                <div className={`absolute inset-0 bg-gradient-to-br ${category.gradient} opacity-90 transition-opacity duration-300`} />
                {/* Content */}
                <div className="relative p-4 sm:p-6">
                  <div className="flex flex-col items-center text-center space-y-3 sm:space-y-4">
                    {/* Icon Container */}
                    <div className="relative inline-flex items-center justify-center bg-white/10 backdrop-blur-sm rounded-xl p-3 sm:p-4 ring-1 ring-white/20 shadow-lg transition-transform duration-300 group-hover:scale-110">
                      {category.icon}
                      {category.secondaryIcon}
                    </div>
                    {/* Text Content */}
                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg font-bold text-white">
                        {category.name}
                      </h3>
                      <p className="text-xs sm:text-sm font-medium text-white/80">
                        {category.description}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trending Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row items-center justify-between mb-6">
          <div className="flex items-center space-x-2">
            <TrendingUp className="w-5 h-5 text-indigo-400" />
            <h2 className="text-2xl font-bold text-gray-100">
              Trending Products
            </h2>
          </div>
          <button
            onClick={handleViewAll}
            className="flex items-center text-indigo-400 hover:text-indigo-300 mt-4 md:mt-0"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4 ml-2" />
          </button>
        </div>
        {loadingProducts ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-600"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {firebaseProducts.map((product) => (
              <div
                key={product.id}
                className="group bg-gray-800 rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all transform hover:translate-y-[-2px] flex flex-col h-[400px]"
              >
                {/* Image container with fixed aspect ratio */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-700">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="w-full h-full object-contain p-4 transform transition-transform duration-300 group-hover:scale-105"
                    onError={(e) => {
                      e.target.src = '/images/placeholder.jpg';
                    }}
                  />
                  {/* Product tag */}
                  {getProductTag(product) && (
                    <div className={`absolute top-2 left-2 ${getProductTag(product).className}`}>
                      {getProductTag(product).icon}
                      <span>{getProductTag(product).text}</span>
                    </div>
                  )}
                </div>
                {/* Product details */}
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-100 mb-1">
                      {product.name}
                    </h4>
                    <p className="text-sm text-gray-400 line-clamp-1">
                      {product.description}
                    </p>
                  </div>
                  <div className="space-y-3 mt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xl font-bold text-gray-100">
                        ₹{product.price?.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-400">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-green-500"></span>
                        In Stock: {product.quantity || 0}
                      </span>
                      <span className="text-xs">
                        Added {new Date(product.createdAt?.seconds * 1000).toLocaleDateString()}
                      </span>
                    </div>
                    <button
                      onClick={loadingStates[product.id] === 'go-to-cart'
                        ? handleGoToCart
                        : () => handleAddToCart(product)}
                      disabled={loadingStates[product.id] === true}
                      className={`w-full py-2.5 rounded-lg font-medium shadow-sm flex items-center justify-center transition-all duration-300 ${loadingStates[product.id] === 'added'
                        ? 'bg-green-500 hover:bg-green-600'
                        : loadingStates[product.id] === 'go-to-cart'
                          ? 'bg-indigo-700 hover:bg-indigo-800'
                          : 'bg-indigo-600 hover:bg-indigo-700'
                        } text-white`}
                    >
                      {loadingStates[product.id] === true ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : loadingStates[product.id] === 'added' ? (
                        <span className="flex items-center">
                          <Check className="w-5 h-5 mr-2" />
                          Added to Cart
                        </span>
                      ) : loadingStates[product.id] === 'go-to-cart' ? (
                        <span className="flex items-center">
                          Go to Cart
                          <ArrowRightCircle className="w-5 h-5 ml-2" />
                        </span>
                      ) : (
                        'Add to Cart'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sold Out Products */}
      {soldOutProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row items-center justify-between mb-6">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 text-gray-400" />
              <h2 className="text-2xl font-bold text-gray-300">
                Sold Out Products
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {soldOutProducts.map((product) => (
              <div
                key={product.id}
                className="group bg-gray-800/60 rounded-xl overflow-hidden shadow-sm flex flex-col h-[400px] opacity-85"
              >
                {/* Image container with fixed aspect ratio */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-700">
                  <div className="absolute inset-0 bg-black/40 z-10 flex items-center justify-center">
                    <span className="px-4 py-2 bg-red-500/80 text-white font-bold rounded-full shadow-lg">
                      SOLD OUT
                    </span>
                  </div>
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="w-full h-full object-contain p-4 grayscale opacity-70"
                    onError={(e) => {
                      e.target.src = '/images/placeholder.jpg';
                    }}
                  />
                </div>
                {/* Product details */}
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-300 mb-1">
                      {product.name}
                    </h4>
                    <p className="text-sm text-gray-500 line-clamp-1">
                      {product.description}
                    </p>
                  </div>
                  <div className="space-y-3 mt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xl font-bold text-gray-300">
                        ₹{product.price?.toLocaleString()}
                      </span>
                      <div className="flex items-center bg-gray-700 px-2 py-1 rounded-full">
                        <Star className="w-4 h-4 text-yellow-400/50" />
                        <span className="ml-1 text-sm font-medium text-gray-400">
                          {product.rating || '4.5'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-red-500"></span>
                        Sold Out
                      </span>
                      <span className="text-xs">
                        Added {new Date(product.createdAt?.seconds * 1000).toLocaleDateString()}
                      </span>
                    </div>
                    <button
                      disabled={true}
                      className="w-full py-2.5 rounded-lg font-medium shadow-sm flex items-center justify-center bg-gray-700 text-gray-400 cursor-not-allowed"
                    >
                      Sold Out
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Footer Section */}
<footer className="bg-gray-800/60 rounded-xl backdrop-blur-sm py-8 px-4 sm:px-6 mx-4 sm:mx-6 mb-4 border border-gray-700/30">
  <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
    {/* Company Info */}
    <div className="text-center md:text-left">
      <div className="flex items-center justify-center md:justify-start mb-4">
        <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-600/20">
          <ShoppingBag className="w-4 h-4 text-white" />
        </div>
        <span className="text-xl font-bold text-white ml-2">BorrowBuddy</span>
      </div>
      <p className="text-gray-400 text-sm">
        Your campus sharing companion that connects students with the items they need.
      </p>
    </div>

    {/* Quick Links */}
    <div className="text-center">
      <h3 className="text-lg font-semibold text-gray-200 mb-4">Quick Links</h3>
      <div className="space-y-2">
        <button onClick={() => router.push('/dashboard')} className="block mx-auto md:mx-0 text-gray-400 hover:text-indigo-400 transition-colors">Home</button>
        <button onClick={() => router.push('/dashboard/products')} className="block mx-auto md:mx-0 text-gray-400 hover:text-indigo-400 transition-colors">All Products</button>
        <button onClick={() => router.push('/dashboard/cart')} className="block mx-auto md:mx-0 text-gray-400 hover:text-indigo-400 transition-colors">My Cart</button>
      </div>
    </div>

    {/* Contact */}
    <div className="text-center md:text-right">
      <h3 className="text-lg font-semibold text-gray-200 mb-4">Contact Us</h3>
      <p className="text-gray-400 text-sm mb-2">
        Have questions or feedback?
      </p>
      <a href="mailto:support@borrowbuddy.com" className="text-indigo-400 hover:text-indigo-300 transition-colors">
      borrowbuddy7@gmail.com
      </a>
    </div>
  </div>
  
  {/* Copyright */}
  <div className="mt-8 pt-4 border-t border-gray-700/30 text-center">
    <p className="text-gray-500 text-sm">
      © {new Date().getFullYear()} BorrowBuddy. All rights reserved.
    </p>
    <p className="text-gray-600 text-xs mt-1">
      Made with 💜 for college students
    </p>
  </div>
</footer>
    </div>
  );
}