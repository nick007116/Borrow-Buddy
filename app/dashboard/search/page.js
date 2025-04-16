'use client';

import { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Sparkles, Tag, SearchX, Star, ShoppingBag, Check } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db, auth } from '../../utils/firebase';
import { getDatabase, ref as dbRef, set, get } from 'firebase/database';

// Create a client component that uses the search params
function SearchContent() {
  const searchParams = useSearchParams();
  const query = searchParams.get('query') || '';
  const router = useRouter();

  const [results, setResults] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingStates, setLoadingStates] = useState({});
  const [currentUserID, setCurrentUserID] = useState(null);

  // Improved relevance algorithm
  const computeRelevance = (product, queryTerms) => {
    let score = 0;
    const name = product.name ? product.name.toLowerCase() : '';
    const description = product.description ? product.description.toLowerCase() : '';
    const category = product.category ? product.category.toLowerCase() : '';

    // Only score if the term actually appears in the product data
    queryTerms.forEach(term => {
      if (term.length < 2) return; // Skip very short search terms
      
      if (name.includes(term)) score += 3;
      if (description.includes(term)) score += 2;
      if (category.includes(term)) score += 1;
    });

    // Additional boosts only if there was already a match
    if (score > 0) {
      // Boost if there is an image
      if (product.imageUrl) score += 0.5;
      // Boost if in stock
      if (product.quantity && product.quantity > 0) score += 0.5;
    }

    return score;
  };

  const performSearch = (searchQuery, products) => {
    try {
      // If no query or empty query, return empty results
      if (!searchQuery || !searchQuery.trim()) return [];

      // Split the searchQuery into terms
      const queryTerms = searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
      if (queryTerms.length === 0) return [];

      // Filter and score
      const scoredProducts = products.map(product => ({
        ...product,
        relevance: computeRelevance(product, queryTerms)
      }));

      // Filter out those with zero relevance
      const filteredProducts = scoredProducts.filter(p => p.relevance > 0);

      // Sort by relevance (descending)
      filteredProducts.sort((a, b) => b.relevance - a.relevance);

      return filteredProducts;
    } catch (error) {
      console.error('Search error:', error);
      return [];
    }
  };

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

  const handleGoToCart = () => {
    router.push('/dashboard/cart');
  };

  useEffect(() => {
    async function fetchProducts() {
      setLoading(true);
      try {
        // Get current user ID
        const user = auth.currentUser;
        if (user) {
          setCurrentUserID(user.uid);
        }
        
        const snapshot = await getDocs(collection(db, 'products'));
        const tempProducts = [];
        snapshot.forEach(doc => {
          const productData = { id: doc.id, ...doc.data() };
          
          // Don't include products created by the current user
          if (!user || (productData.sellerId !== user.uid)) {
            tempProducts.push(productData);
          }
        });
        
        setAllProducts(tempProducts);

        // Filter out sold out items
        const availableProducts = tempProducts.filter(product => product.quantity > 0);

        const searchResults = performSearch(query, availableProducts);
        setResults(searchResults);

      } catch (error) {
        console.error('Error fetching products:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchProducts();
  }, [query]);

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4">
      {/* Better styled search header */}
      <div className="bg-gray-800 p-6 rounded-xl shadow-lg">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-white">
                {query ? `Search results for "${query}"` : 'Search'}
              </h1>
              {results.length > 0 && (
                <span className="bg-indigo-600 text-white text-xs font-medium px-2.5 py-1 rounded-full">
                  {results.length} found
                </span>
              )}
            </div>
            {query && (
              <p className="text-gray-400 mt-1">
                Showing products matching your search criteria
              </p>
            )}
          </div>
          
          <Link href="/dashboard" className="flex items-center text-indigo-400 hover:text-indigo-300 transition-colors px-4 py-2 rounded-lg hover:bg-gray-700">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 bg-gray-800 rounded-xl">
          <div className="flex flex-col items-center">
            <Loader2 className="w-12 h-12 animate-spin text-indigo-500" />
            <p className="mt-4 text-gray-400">Searching products...</p>
          </div>
        </div>
      ) : results.length > 0 ? (
        <div>
          {/* Search Results */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {results.map(product => (
              <div
                key={product.id}
                className="bg-gray-800 rounded-xl overflow-hidden shadow-lg transition-all duration-300 hover:shadow-xl hover:shadow-indigo-900/20 flex flex-col"
              >
                <div className="h-52 overflow-hidden bg-gray-700 relative">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-contain p-4 transform transition-transform duration-300 hover:scale-105"
                      onError={(e) => {
                        e.target.src = '/images/placeholder.jpg';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Tag className="w-12 h-12 text-gray-500" />
                    </div>
                  )}
                  {product.quantity > 10 && (
                    <div className="absolute top-2 left-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-3 py-1.5 rounded-full flex items-center text-sm font-medium shadow-lg shadow-indigo-500/30">
                      <Sparkles className="w-3.5 h-3.5 mr-1 text-yellow-300" />
                      <span>Trending</span>
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="text-lg font-bold text-white mb-2">
                    {product.name}
                  </h3>
                  <p className="text-sm text-gray-400 mb-3 line-clamp-2 flex-1">
                    {product.description}
                  </p>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xl font-bold text-white">
                      ₹{product.price?.toLocaleString() || 'N/A'}
                    </span>
                    <div className="flex items-center bg-gray-700 px-2 py-1 rounded-full">
                      <Star className="w-3.5 h-3.5 text-yellow-400 mr-1" />
                      <span className="text-sm font-medium text-gray-300">
                        {product.rating || '4.5'}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleAddToCart(product)}
                    className="block w-full text-center py-2.5 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-white transition-colors duration-300 font-medium flex items-center justify-center"
                  >
                    {loadingStates[product.id] === true ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Adding...
                      </>
                    ) : loadingStates[product.id] === 'added' ? (
                      <>
                        <Check className="w-4 h-4 mr-2" />
                        Added to Cart
                      </>
                    ) : loadingStates[product.id] === 'go-to-cart' ? (
                      <>
                        <ShoppingBag className="w-4 h-4 mr-2" />
                        Go To Cart
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4 mr-2" />
                        Add to Cart
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center py-16 bg-gray-800 rounded-xl shadow-inner">
          <SearchX className="w-16 h-16 mx-auto text-gray-600 mb-4" />
          <h3 className="text-xl font-bold text-gray-200 mb-2">No products found</h3>
          <p className="text-gray-400 mb-6 max-w-md mx-auto">
            We couldn&apos;t find any products matching your search{" "}
            <span className="text-white font-medium">"{query}"</span>
          </p>
          <Link
            href="/dashboard"
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-white transition-colors inline-flex items-center"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Link>
        </div>
      )}
    </div>
  );
}

// Main page component
export default function SearchPage() {
  return (
    <Suspense fallback={<div>Loading search results...</div>}>
      <SearchContent />
    </Suspense>
  );
}