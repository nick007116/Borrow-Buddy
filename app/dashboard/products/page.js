'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  ChevronUp,
  Check,
  Loader2,
  ArrowRightCircle,
  Star,
  Sparkles,
  SlidersHorizontal,
  XCircle,
  Filter,
  ShoppingBag
} from 'lucide-react';
import { auth, db } from '../../utils/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  query,
  where,
  getDocs
} from 'firebase/firestore';
import { getDatabase, ref as dbRef, set, get } from 'firebase/database';

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingStates, setLoadingStates] = useState({});
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  
  // Filter states
  const [filters, setFilters] = useState({
    category: '',
    priceRange: { min: 0, max: 50000 },
    includeOutOfStock: false,
    searchQuery: '' // Removed search query
  });
  
  // Available categories from products
  const [categories, setCategories] = useState([]);
  
  // Collapsed state for filter sections
  const [collapsed, setCollapsed] = useState({
    categories: false,
    price: false
  });

  // Toggle collapse state for filter sections
  const toggleCollapse = (section) => {
    setCollapsed(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  // Handle adding product to cart
  const handleAddToCart = async (product) => {
    const user = auth.currentUser;
    if (!user) {
      router.push('/login');
      return;
    }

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
        quantity: 1
      });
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

  // Navigate to cart page
  const handleGoToCart = () => {
    router.push('/dashboard/cart');
  };

  // Get product tag for trending items
  const getProductTag = (product) => {
    if (product.quantity > 10) {
      return {
        text: 'Trending',
        icon: <Sparkles className="w-3.5 h-3.5 mr-1 text-yellow-300" />,
        className: "bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-3 py-1.5 rounded-full flex items-center text-xs font-medium shadow-lg shadow-indigo-500/30"
      };
    }
    return null;
  };

  // Handle category filter change
  const handleCategoryChange = (category) => {
    setFilters(prev => ({
      ...prev,
      category: prev.category === category ? '' : category
    }));
  };

  // Handle price filter change
  const handlePriceChange = (type, value) => {
    setFilters(prev => ({
      ...prev,
      priceRange: {
        ...prev.priceRange,
        [type]: value
      }
    }));
  };

  // Toggle including out of stock items
  const handleIncludeOutOfStock = () => {
    setFilters(prev => ({
      ...prev,
      includeOutOfStock: !prev.includeOutOfStock
    }));
  };

  // Apply all filters to products
  const applyFilters = () => {
    let result = [...products];
  
    // Apply category filter
    if (filters.category) {
      result = result.filter(product => {
        // Check if product.category is a string before calling toLowerCase()
        return typeof product.category === 'string' &&
               product.category.toLowerCase() === filters.category.toLowerCase();
      });
    }
  
    // Apply price range filter
    result = result.filter(product =>
      product.price >= filters.priceRange.min &&
      product.price <= filters.priceRange.max
    );
  
    // Apply out of stock filter
    if (!filters.includeOutOfStock) {
      result = result.filter(product => product.quantity > 0);
    }
  
    setFilteredProducts(result);
  };

  // Effect to apply filters whenever filters change
  useEffect(() => {
    if (products.length > 0) {
      applyFilters();
    }
  }, [filters, products]);

  // Effect to handle URL parameters and fetch products
  useEffect(() => {
    // Get category from URL if present (only on first load)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const categoryParam = params.get('category');
      
      if (categoryParam) {
        setFilters(prev => ({
          ...prev,
          category: categoryParam.toLowerCase()
        }));
      }
    }

    // Fetch products and user cart data
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        setLoading(true);
        let productsQuery;
        
        if (user) {
          // Also load cart items for the current user from Realtime Database
          const dbRT = getDatabase();
          const cartRef = dbRef(dbRT, `carts/${user.uid}`);
          const cartSnapshot = await get(cartRef);
          if (cartSnapshot.exists()) {
            const cartData = cartSnapshot.val();
            Object.keys(cartData).forEach((productId) => {
              setLoadingStates(prev => ({ ...prev, [productId]: 'go-to-cart' }));
            });
          }
        }
        
        productsQuery = query(collection(db, 'products'));
        const productsSnapshot = await getDocs(productsQuery);
        const productsData = productsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        setProducts(productsData);
        setFilteredProducts(productsData);
        
        // Extract unique categories
        const uniqueCategories = [...new Set(productsData
          .filter(product => product.category)
          .map(product => product.category.toLowerCase()))]
          .map(cat => cat.charAt(0).toUpperCase() + cat.slice(1));
        
        setCategories(uniqueCategories);
        
      } catch (error) {
        console.error('Error fetching products:', error);
      } finally {
        setLoading(false);
      }
    });
    
    return () => unsubscribe();
  }, []);

  return (
    <div className="bg-gray-900 min-h-screen text-white pb-12">
      {/* Header with title */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <h1 className="text-3xl font-bold text-gray-100">All Products</h1>
          <button 
            className="md:hidden flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 py-2 px-4 rounded-lg"
            onClick={() => setShowMobileFilters(true)}
          >
            <Filter className="w-5 h-5" />
            <span>Filters</span>
          </button>
        </div>

        {/* Mobile Filters Sidebar (Overlay) */}
        {showMobileFilters && (
          <div className="fixed inset-0 z-50 bg-black/70 flex md:hidden">
            <div className="w-[80%] max-w-sm bg-gray-800 h-full overflow-y-auto p-4 ml-auto animate-slideInRight">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-100">Filters</h2>
                <button 
                  onClick={() => setShowMobileFilters(false)}
                  className="p-1 rounded-full bg-gray-700 hover:bg-gray-600 transition-colors"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
              {/* Filter content - same as desktop */}
              <FilterContent 
                filters={filters}
                categories={categories}
                collapsed={collapsed}
                toggleCollapse={toggleCollapse}
                handleCategoryChange={handleCategoryChange}
                handlePriceChange={handlePriceChange}
                handleIncludeOutOfStock={handleIncludeOutOfStock}
              />
              <button 
                onClick={() => setShowMobileFilters(false)}
                className="w-full mt-6 bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg transition-colors"
              >
                Apply Filters
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-6">
          {/* Desktop Filters Sidebar */}
          <div className="hidden md:block w-64 flex-shrink-0">
            <div className="bg-gray-800 rounded-xl p-5 sticky top-4">
              <h2 className="text-xl font-bold text-gray-100 mb-6 flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5" />
                Filters
              </h2>
              <FilterContent 
                filters={filters}
                categories={categories}
                collapsed={collapsed}
                toggleCollapse={toggleCollapse}
                handleCategoryChange={handleCategoryChange}
                handlePriceChange={handlePriceChange}
                handleIncludeOutOfStock={handleIncludeOutOfStock}
              />
            </div>
          </div>
          
          {/* Products Grid */}
          <div className="flex-1">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-600"></div>
              </div>
            ) : filteredProducts.length > 0 ? (
              <div>
                <p className="text-gray-400 mb-4">{filteredProducts.length} products found</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard 
                      key={product.id}
                      product={product}
                      loadingState={loadingStates[product.id]}
                      getProductTag={getProductTag}
                      handleAddToCart={() => handleAddToCart(product)}
                      handleGoToCart={handleGoToCart}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <ShoppingBag className="w-12 h-12 text-gray-500 mb-3" />
                <h3 className="text-xl font-medium text-gray-300">No products found</h3>
                <p className="text-gray-500 mt-1">Try adjusting your filters</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Shared filter content for both mobile and desktop 
function FilterContent({
  filters,
  categories,
  collapsed,
  toggleCollapse,
  handleCategoryChange,
  handlePriceChange,
  handleIncludeOutOfStock
})  {
  return (
    <div className="space-y-6">
      {/* Categories */}
      <div className="border-b border-gray-700 pb-6">
        <button 
          className="flex items-center justify-between w-full text-left font-medium mb-2"
          onClick={() => toggleCollapse('categories')}
        >
          <span>Categories</span>
          {collapsed.categories ? 
            <ChevronDown className="w-4 h-4" /> : 
            <ChevronUp className="w-4 h-4" />
          }
        </button>
        
        {!collapsed.categories && (
          <div className="mt-2 space-y-2">
            {categories.map((category) => (
              <div key={category} className="flex items-center">
                <button
                  onClick={() => handleCategoryChange(category)}
                  className={`flex items-center justify-center w-5 h-5 rounded border ${
                    filters.category === category
                      ? 'bg-indigo-600 border-indigo-600'
                      : 'border-gray-600'
                  } mr-3`}
                >
                  {filters.category === category && <Check className="w-3 h-3 text-white" />}
                </button>
                <span className="text-gray-300">{category}</span>
              </div>
            ))}
            {categories.length === 0 && (
              <p className="text-sm text-gray-500">No categories available</p>
            )}
          </div>
        )}
      </div>
      
      {/* Price Range */}
      <div className="border-b border-gray-700 pb-6">
        <button 
          className="flex items-center justify-between w-full text-left font-medium mb-2"
          onClick={() => toggleCollapse('price')}
        >
          <span>Price Range</span>
          {collapsed.price ? 
            <ChevronDown className="w-4 h-4" /> : 
            <ChevronUp className="w-4 h-4" />
          }
        </button>
        
        {!collapsed.price && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Min (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={filters.priceRange.min}
                  onChange={(e) => handlePriceChange('min', parseInt(e.target.value) || 0)}
                  className="w-full bg-gray-700 border border-gray-600 rounded py-1.5 px-3 text-gray-200"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Max (₹)</label>
                <input
                  type="number"
                  min={filters.priceRange.min}
                  value={filters.priceRange.max}
                  onChange={(e) => handlePriceChange('max', parseInt(e.target.value) || 0)}
                  className="w-full bg-gray-700 border border-gray-600 rounded py-1.5 px-3 text-gray-200"
                />
              </div>
            </div>
            
            <div className="px-2">
              <div className="h-2 bg-gray-700 rounded-full mt-2">
                <div 
                  className="h-2 bg-indigo-600 rounded-full"
                  style={{ 
                    width: `${Math.min(100, (filters.priceRange.max / 50000) * 100)}%`,
                    marginLeft: `${Math.min(100, (filters.priceRange.min / 50000) * 100)}%`
                  }}
                ></div>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Include Out of Stock */}
      <div>
        <div className="flex items-center">
          <button
            onClick={handleIncludeOutOfStock}
            className={`flex items-center justify-center w-5 h-5 rounded ${
              filters.includeOutOfStock
                ? 'bg-indigo-600 border-indigo-600'
                : 'border border-gray-600'
            } mr-3`}
          >
            {filters.includeOutOfStock && <Check className="w-3 h-3 text-white" />}
          </button>
          <span className="text-gray-300">Show out of stock items</span>
        </div>
      </div>
    </div>
  );
}

function ProductCard({ product, loadingState, getProductTag, handleAddToCart, handleGoToCart }) {
  const isSoldOut = product.quantity <= 0;
  
  return (
    <div className={`group bg-gray-800 rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col ${isSoldOut ? 'opacity-85' : ''}`}>
      {/* Image container with fixed aspect ratio */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-700">
        {isSoldOut && (
          <div className="absolute inset-0 bg-black/40 z-10 flex items-center justify-center">
            <span className="px-4 py-2 bg-red-500/80 text-white font-bold rounded-full shadow-lg">
              SOLD OUT
            </span>
          </div>
        )}
        <img
          src={product.imageUrl}
          alt={product.name}
          className={`w-full h-full object-contain p-4 transition-transform duration-300 group-hover:scale-105 ${isSoldOut ? 'grayscale opacity-70' : ''}`}
          onError={(e) => {
            e.target.src = '/images/placeholder.jpg';
          }}
        />
        {/* Product tag */}
        {getProductTag(product) && !isSoldOut && (
          <div className={`absolute top-2 left-2 ${getProductTag(product).className}`}>
            {getProductTag(product).icon}
            <span>{getProductTag(product).text}</span>
          </div>
        )}
      </div>
      
      {/* Product details */}
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <h4 className={`text-lg font-semibold ${isSoldOut ? 'text-gray-300' : 'text-gray-100'}`}>
              {product.name}
            </h4>
          </div>
          <p className={`text-sm line-clamp-2 ${isSoldOut ? 'text-gray-500' : 'text-gray-400'}`}>
            {product.description}
          </p>
          
          {product.category && (
            <span className="inline-block mt-2 text-xs font-medium bg-gray-700 text-gray-300 px-2 py-1 rounded">
              {product.category}
            </span>
          )}
        </div>
        
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className={`text-xl font-bold ${isSoldOut ? 'text-gray-300' : 'text-gray-100'}`}>
              ₹{product.price?.toLocaleString()}
            </span>
          </div>
          
          <div className="flex items-center justify-between text-sm text-gray-400">
            <span className="flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full ${isSoldOut ? 'bg-red-500' : 'bg-green-500'}`}></span>
              {isSoldOut ? 'Sold Out' : `In Stock: ${product.quantity}`}
            </span>
          </div>
          
          <button
            onClick={loadingState === 'go-to-cart' ? handleGoToCart : handleAddToCart}
            disabled={loadingState === true || isSoldOut}
            className={`w-full py-2.5 rounded-lg font-medium shadow-sm flex items-center justify-center transition-all duration-300 
              ${isSoldOut
                ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                : loadingState === 'added'
                  ? 'bg-green-500 hover:bg-green-600 text-white'
                  : loadingState === 'go-to-cart'
                    ? 'bg-indigo-700 hover:bg-indigo-800 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
          >
            {loadingState === true ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : loadingState === 'added' ? (
              <span className="flex items-center">
                <Check className="w-5 h-5 mr-2" />
                Added to Cart
              </span>
            ) : loadingState === 'go-to-cart' ? (
              <span className="flex items-center">
                Go to Cart
                <ArrowRightCircle className="w-5 h-5 ml-2" />
              </span>
            ) : isSoldOut ? (
              'Sold Out'
            ) : (
              'Add to Cart'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}