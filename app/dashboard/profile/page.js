'use client';
import { useState, useEffect } from 'react';
import { auth, db } from '../../utils/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  orderBy,
  getDocs,
  deleteDoc
} from 'firebase/firestore';
import { Package, Search, Star, Trash, User, Mail, MapPin, Phone, ShoppingBag } from 'lucide-react';
import { deleteImageFromSupabase } from '../../utils/Supabase';
import Link from 'next/link';

export default function ProfilePage() {
  const [userInfo, setUserInfo] = useState(null);
  const [listings, setListings] = useState([]);
  const [orderCount, setOrderCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          // Get user details
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            setUserInfo(userDoc.data());
          }
          
          // Fetch all products owned by the user
          const productsQuery = query(
            collection(db, 'products'),
            where('sellerId', '==', user.uid),
            orderBy('createdAt', 'desc')
          );
          const productsSnapshot = await getDocs(productsQuery);
          const listingsData = productsSnapshot.docs.map(docSnap => ({
            id: docSnap.id,
            ...docSnap.data()
          }));
          setListings(listingsData);
          
          // Fetch order count for the user
          const ordersQuery = query(
            collection(db, 'orders'),
            where('userId', '==', user.uid)
          );
          const ordersSnapshot = await getDocs(ordersQuery);
          setOrderCount(ordersSnapshot.size);
          
        } catch (error) {
          console.error('Error fetching data:', error);
        } finally {
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleDelete = async (listing) => {
    if (!confirm('Are you sure you want to delete this listing?')) return;
    try {
      // Delete image from Supabase first using the stored file path
      if (listing.imageFilePath) {
        await deleteImageFromSupabase(listing.imageFilePath);
      }
      // Then delete the document from Firestore
      await deleteDoc(doc(db, 'products', listing.id));
      // Remove from local state
      setListings((prev) => prev.filter((item) => item.id !== listing.id));
    } catch (error) {
      console.error('Error deleting listing:', error);
      alert('Failed to delete listing. Please try again.');
    }
  };

  // Filter and sort listings
  const filteredListings = listings
    .filter((listing) => {
      const matchesSearch = listing.name?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFilter = selectedFilter === 'all' ? true : listing.category === selectedFilter;
      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      if (sortBy === 'date') {
        return (b.createdAt || 0) - (a.createdAt || 0);
      }
      if (sortBy === 'price-high') {
        return (b.price || 0) - (a.price || 0);
      }
      if (sortBy === 'price-low') {
        return (a.price || 0) - (b.price || 0);
      }
      return 0;
    });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 lg:space-y-12 animate-fadeIn">
      {/* Enhanced Profile Card */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 lg:p-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Profile Information</h2>
        </div>

        <div className="flex flex-col md:flex-row gap-8">
          {/* Profile Image */}
          <div className="flex flex-col items-center">
            <div className="w-28 h-28 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white text-3xl font-bold overflow-hidden">
              {userInfo?.profilePicture ? (
                <img 
                  src={userInfo.profilePicture} 
                  alt={userInfo.name} 
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.target.textContent = userInfo.name?.charAt(0).toUpperCase() || 'U';
                    e.target.style.display = 'flex';
                    e.target.style.alignItems = 'center';
                    e.target.style.justifyContent = 'center';
                  }}
                />
              ) : (
                userInfo?.name?.charAt(0).toUpperCase() || 'U'
              )}
            </div>
            <p className="mt-3 text-center font-medium text-gray-900 dark:text-white text-lg">
              {userInfo?.name || 'User'}
            </p>
            <p className="text-sm text-center text-gray-500 dark:text-gray-400">
              Member since {userInfo?.createdAt ? new Date(userInfo.createdAt).toLocaleDateString() : 'Unknown'}
            </p>
          </div>

          {/* Profile Details */}
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-start">
                <User className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                <div className="ml-3">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Full Name</p>
                  <p className="text-base lg:text-lg font-medium text-gray-900 dark:text-white">
                    {userInfo?.name || 'Not set'}
                  </p>
                </div>
              </div>
              
              <div className="flex items-start">
                <Mail className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                <div className="ml-3">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Email Address</p>
                  <p className="text-base lg:text-lg font-medium text-gray-900 dark:text-white break-all">
                    {userInfo?.email || 'Not set'}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-start">
                <Phone className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                <div className="ml-3">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Phone Number</p>
                  <p className="text-base lg:text-lg font-medium text-gray-900 dark:text-white">
                    {userInfo?.phone || 'Not set'}
                  </p>
                </div>
              </div>
              
              <div className="flex items-start">
                <MapPin className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
                <div className="ml-3">
                  <p className="text-sm text-gray-500 dark:text-gray-400">College</p>
                  <p className="text-base lg:text-lg font-medium text-gray-900 dark:text-white">
                    {userInfo?.collegeName || 'Not set'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
          <div className="bg-gradient-to-r from-indigo-500/10 to-purple-500/10 dark:from-indigo-600/20 dark:to-purple-600/20 rounded-xl p-4 flex items-center">
            <div className="w-12 h-12 bg-indigo-500 rounded-lg flex items-center justify-center">
              <Package className="w-6 h-6 text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500 dark:text-gray-400">Listed Products</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">{listings.length}</p>
            </div>
          </div>
          
          <div className="bg-gradient-to-r from-green-500/10 to-teal-500/10 dark:from-green-600/20 dark:to-teal-600/20 rounded-xl p-4 flex items-center">
            <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center">
              <Star className="w-6 h-6 text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500 dark:text-gray-400">Average Rating</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">
                {listings.length > 0 
                  ? (listings.reduce((acc, item) => acc + (parseFloat(item.rating) || 4.5), 0) / listings.length).toFixed(1)
                  : 'N/A'}
              </p>
            </div>
          </div>
          
          <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 dark:from-amber-600/20 dark:to-orange-600/20 rounded-xl p-4 flex items-center">
            <div className="w-12 h-12 bg-amber-500 rounded-lg flex items-center justify-center">
              <ShoppingBag className="w-6 h-6 text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Orders</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">
                {orderCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4 lg:p-5">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search listings..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          
          {/* Category Filter */}
          <select
            value={selectedFilter}
            onChange={(e) => setSelectedFilter(e.target.value)}
            className="px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
          >
            <option value="all">All Categories</option>
            <option value="electronics">Electronics</option>
            <option value="fashion">Fashion</option>
            <option value="books">Books</option>
            <option value="sports">Sports</option>
            <option value="furniture">Furniture</option>
            <option value="other">Other</option>
          </select>

          {/* Sort Options */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
          >
            <option value="date">Latest First</option>
            <option value="price-high">Price: High to Low</option>
            <option value="price-low">Price: Low to High</option>
          </select>
        </div>
      </div>

      {/* Listings Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            Your Listings
            <span className="text-sm font-normal text-gray-500">({filteredListings.length} items)</span>
          </h2>
          
          <Link 
            href="/dashboard/sell" 
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Add New Listing
          </Link>
        </div>
        
        {filteredListings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredListings.map((listing) => (
              <div
                key={listing.id}
                className="group bg-white dark:bg-gray-800 rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow flex flex-col h-[400px]"
              >
                {/* Image container with fixed aspect ratio */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-100 dark:bg-gray-700">
                  <img
                    src={listing.imageUrl}
                    alt={listing.name}
                    className="w-full h-full object-contain p-4 transform group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      e.target.src = '/images/placeholder.jpg';
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                
                  {/* Category Badge */}
                  {listing.category && (
                    <span className="absolute top-2 left-2 bg-gray-900/70 text-white text-xs px-2 py-1 rounded-full">
                      {listing.category}
                    </span>
                  )}
                </div>

                {/* Product details */}
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                      {listing.name}
                    </h4>
                    <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                      {listing.description}
                    </p>
                  </div>

                  <div className="space-y-3 mt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xl font-bold text-gray-900 dark:text-white">
                        ₹{listing.price?.toLocaleString() || '0'}
                      </span>
                      <div className="flex items-center bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-full">
                        <Star className="w-4 h-4 text-yellow-400" />
                        <span className="ml-1 text-sm font-medium text-gray-600 dark:text-gray-300">
                          {listing.rating || '4.5'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <span className={`w-2 h-2 rounded-full ${listing.quantity > 0 ? 'bg-green-500' : 'bg-red-500'}`}></span>
                        {listing.quantity > 0 ? `In Stock: ${listing.quantity}` : 'Out of Stock'}
                      </span>
                      <span className="text-xs">
                        {listing.createdAt?.toDate
                          ? listing.createdAt.toDate().toLocaleDateString()
                          : listing.createdAt ? new Date(listing.createdAt).toLocaleDateString() : 'Unknown date'}
                      </span>
                    </div>

                    <button
                      onClick={() => handleDelete(listing)}
                      className="w-full py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium shadow-sm flex items-center justify-center gap-2"
                    >
                      <Trash className="w-4 h-4" />
                      <span>Delete Listing</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : searchTerm || selectedFilter !== 'all' ? (
          <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-xl">
            <Search className="w-12 h-12 mx-auto text-gray-400" />
            <p className="mt-2 text-gray-900 dark:text-white font-medium">No results found</p>
            <p className="text-gray-500 dark:text-gray-400">Try adjusting your search or filter criteria</p>
          </div>
        ) : (
          <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-xl">
            <Package className="w-12 h-12 mx-auto text-gray-400" />
            <p className="mt-2 text-gray-900 dark:text-white font-medium">No listings yet</p>
            <p className="text-gray-500 dark:text-gray-400 mb-4">Start selling items to see them here</p>
            <Link
              href="/dashboard/sell"
              className="inline-block px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              Create Your First Listing
            </Link>
          </div>
        )}
      </div>
      
      {/* Animation styles */}
      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fadeIn {
          animation: fadeIn 0.5s ease-out;
        }
      `}</style>
    </div>
  );
}