'use client';
import { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Clock,
  Check,
  X,
  ArrowLeft,
  AlertCircle,
  Package,
  Receipt,
  CreditCard,
  Tag,
  Phone,
  Mail,
  User,
  XCircle,
  MapPin,
  RefreshCw
} from 'lucide-react';
import Link from 'next/link';
import { auth, db } from '../../utils/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  addDoc,
  serverTimestamp,
  onSnapshot
} from 'firebase/firestore';
import { useRouter } from 'next/navigation';

export default function OrderHistoryPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [permissionError, setPermissionError] = useState(false);
  const [processingAction, setProcessingAction] = useState(null);
  const router = useRouter();

  const fetchOrders = async (user) => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      // Query orders where the "userId" field equals the authenticated user's uid
      const ordersQuery = query(
        collection(db, 'orders'),
        where('userId', '==', user.uid),
        orderBy('timestamp', 'desc')
      );

      try {
        const ordersSnapshot = await getDocs(ordersQuery);
        if (ordersSnapshot.empty) {
          setOrders([]);
          setLoading(false);
          return;
        }

        // Create a map to store order data by ID
        const orderData = {};
        ordersSnapshot.docs.forEach(docSnap => {
          orderData[docSnap.id] = {
            id: docSnap.id,
            ...docSnap.data(),
            // sellerDetails will now hold grouped seller info with an array of product titles
            sellerDetails: []
          };
        });

        // For each order, group items by sellerId and collect product titles
        await Promise.all(
          Object.values(orderData).map(async (order) => {
            const sellerMap = {};
            (order.items || []).forEach(item => {
              if (item.sellerId) {
                if (!sellerMap[item.sellerId]) {
                  sellerMap[item.sellerId] = { productTitles: [item.title] };
                } else {
                  sellerMap[item.sellerId].productTitles.push(item.title);
                }
              }
            });
            
            const sellerGroups = [];
            for (const sellerId in sellerMap) {
              try {
                const sellerDoc = await getDoc(doc(db, 'users', sellerId));
                if (sellerDoc.exists()) {
                  sellerGroups.push({
                    id: sellerId,
                    ...sellerDoc.data(),
                    productTitles: sellerMap[sellerId].productTitles
                  });
                }
              } catch (error) {
                console.error("Error fetching seller info for sellerId:", sellerId, error);
              }
            }
            order.sellerDetails = sellerGroups;
          })
        );

        // Convert order data map to an array and sort by timestamp descending
        const ordersArray = Object.values(orderData).sort((a, b) => {
          return b.timestamp?.seconds - a.timestamp?.seconds;
        });
        setOrders(ordersArray);
      } catch (error) {
        console.error("Error fetching orders:", error);
        if (error.code === 'permission-denied') {
          setPermissionError(true);
        }
        setOrders([]);
      }
    } catch (error) {
      console.error("Error in order history page:", error);
    } finally {
      setLoading(false);
    }
  };

  // Inside your useEffect
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        await fetchOrders(user);
        
        // Add real-time listener for order status changes
        const ordersQuery = query(
          collection(db, 'orders'),
          where('userId', '==', user.uid)
        );
        
        const unsubscribeOrders = onSnapshot(ordersQuery, (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            const changedDoc = change.doc;
            
            if (change.type === 'modified') {
              console.log(`Order modified: ${changedDoc.id}`, changedDoc.data());
              setOrders(prev => 
                prev.map(order => order.id === changedDoc.id ? 
                  { ...order, ...changedDoc.data() } : order
                )
              );
            } else if (change.type === 'added') {
              console.log(`New order added: ${changedDoc.id}`, changedDoc.data());
              // Check if we already have this order
              setOrders(prev => {
                if (!prev.find(o => o.id === changedDoc.id)) {
                  return [...prev, { id: changedDoc.id, ...changedDoc.data() }];
                }
                return prev;
              });
            }
          });
        }, (error) => {
          console.error("Error in orders listener:", error);
        });
        
        return () => {
          unsubscribeOrders();
        };
      } else {
        setLoading(false);
      }
    });
    
    return () => unsubscribeAuth();
  }, []);

  const handleCancelOrder = async (order) => {
    if (!confirm("Are you sure you want to cancel this order?")) {
      return;
    }
    
    setProcessingAction(order.id);
    try {
      // Update the order directly without transaction
      const orderRef = doc(db, 'orders', order.id);
      await updateDoc(orderRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
        cancelledAt: serverTimestamp(),
        cancelledBy: 'buyer',
        cancelledById: auth.currentUser.uid
      });
      
      // If there are related borrow notifications in the orders collection, update those too
      if (order.isBorrowRequest) {
        const relatedNotificationsQuery = query(
          collection(db, 'orders'),
          where('borrowId', '==', order.id),
          where('isBorrowNotification', '==', true)
        );
        
        const relatedDocs = await getDocs(relatedNotificationsQuery);
        const updatePromises = relatedDocs.docs.map(docSnap => 
          updateDoc(doc(db, 'orders', docSnap.id), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
            cancelledAt: serverTimestamp(),
            cancelledBy: 'buyer',
            cancelledById: auth.currentUser.uid
          })
        );
        
        await Promise.all(updatePromises);
      }
      
      // Update UI state immediately for better UX
      setOrders(orders.map(item =>
        item.id === order.id ? { 
          ...item, 
          status: 'cancelled',
          cancelledAt: serverTimestamp(),
          cancelledBy: 'buyer',
          cancelledById: auth.currentUser.uid
        } : item
      ));
      
    } catch (error) {
      console.error("Error cancelling order:", error);
      alert(`Failed to cancel order: ${error.message}`);
    } finally {
      setProcessingAction(null);
    }
  };

  const handleContactSeller = (seller) => {
    if (seller && seller.phone) {
      window.location.href = `tel:91+${seller.phone}`;
    } else {
      alert("Seller's phone number is not available.");
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-800/30 dark:text-yellow-300">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-800/30 dark:text-green-300">
            <Check className="w-3 h-3 mr-1" />
            Approved
          </span>
        );
      case 'rejected':
      case 'cancelled':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-800/30 dark:text-red-300">
            <X className="w-3 h-3 mr-1" />
            {status === 'cancelled' ? 'Cancelled' : 'Rejected'}
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-800/30 dark:text-blue-300">
            <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
            Processing
          </span>
        );
      case 'delivered':
      case 'fulfilled':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800 dark:bg-indigo-800/30 dark:text-indigo-300">
            <Package className="w-3 h-3 mr-1" />
            {status === 'fulfilled' ? 'Fulfilled' : 'Delivered'}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300">
            {status}
          </span>
        );
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Unknown date';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) {
      return `Today at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return `Yesterday at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
    return date.toLocaleDateString([], {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getOrderNumber = (id) => {
    return `BB-${id.substring(0, 6).toUpperCase()}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (permissionError) {
    return (
      <div className="space-y-6 animate-fadeIn">
        <div className="flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center text-indigo-600 hover:text-indigo-500 transition-colors">
            <ArrowLeft className="w-5 h-5 mr-2" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
        <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 p-4 rounded-md">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <AlertCircle className="h-5 w-5 text-red-500" />
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800 dark:text-red-400">Permission Error</h3>
              <div className="mt-2 text-sm text-red-700 dark:text-red-300">
                <p>You don't have permission to access your order history. This might be because:</p>
                <ul className="list-disc pl-5 space-y-1 mt-2">
                  <li>Your session has expired</li>
                  <li>Database permissions aren't properly set up</li>
                </ul>
                <p className="mt-3">Try refreshing the page or signing out and back in again.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn max-w-7xl mx-auto px-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 transition-colors">
          <ArrowLeft className="w-5 h-5 mr-2" />
          <span>Back to Dashboard</span>
        </Link>
      </div>

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center">
          <Receipt className="w-8 h-8 mr-3 text-indigo-600 dark:text-indigo-400" />
          Order History
        </h1>
        <p className="text-gray-600 dark:text-gray-300 mt-2">View and manage your borrow history</p>
      </div>

      {/* Orders */}
      <div>
        {orders.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-white dark:bg-gray-800 rounded-xl overflow-hidden shadow-lg border border-gray-200 dark:border-gray-700 transition-all duration-200 flex flex-col"
              >
                {/* Order Header */}
                <div className="p-5 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <div className="flex items-center">
                      <Receipt className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mr-2" />
                      <h3 className="font-semibold text-gray-900 dark:text-white">Order #{getOrderNumber(order.id)}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm text-gray-600 dark:text-gray-300">{formatDate(order.timestamp)}</span>
                      {order.status && <div>{getStatusBadge(order.status)}</div>}
                    </div>
                  </div>
                </div>

                {/* Order Content */}
                <div className="p-5 overflow-y-auto flex-grow" style={{ maxHeight: '20rem' }}>
                  {/* Seller Details */}
                  <div className="mb-4">
                    <h4 className="font-medium text-gray-900 dark:text-white mb-2">Seller Details</h4>
                    {order.sellerDetails && order.sellerDetails.length > 0 ? (
                      order.sellerDetails.map((seller, idx) => (
                        <div key={idx} className="p-3 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600">
                          <p className="font-medium text-gray-900 dark:text-white mb-2">
                            {seller.productTitles.join(', ') || 'Product'}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                            <div className="flex items-start">
                              <User className="w-4 h-4 text-gray-500 dark:text-gray-400 mr-2 mt-0.5" />
                              <div>
                                <span className="text-xs text-gray-500 dark:text-gray-400 block">Name</span>
                                <span className="text-gray-700 dark:text-gray-300">{seller.displayName || seller.name || 'Unknown'}</span>
                              </div>
                            </div>
                            <div className="flex items-start">
                              <Mail className="w-4 h-4 text-gray-500 dark:text-gray-400 mr-2 mt-0.5" />
                              <div>
                                <span className="text-xs text-gray-500 dark:text-gray-400 block">Email</span>
                                <span className="text-gray-700 dark:text-gray-300">{seller.email || 'Not provided'}</span>
                              </div>
                            </div>
                            <div className="flex items-start">
                              <Phone className="w-4 h-4 text-gray-500 dark:text-gray-400 mr-2 mt-0.5" />
                              <div>
                                <span className="text-xs text-gray-500 dark:text-gray-400 block">Phone</span>
                                <span className="text-gray-700 dark:text-gray-300">{seller.phone || 'Not provided'}</span>
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => handleContactSeller(seller)}
                            className="mt-3 px-4 py-2 rounded-md text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                          >
                            Contact Now
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500 dark:text-gray-400">No seller details available</p>
                    )}
                  </div>

                  {/* Items Grid */}
                  <div className="space-y-4">
                    {(order.items || []).map((item, index) => (
                      <div key={index} className="flex items-start p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                        <div className="flex-shrink-0">
                          <div className="w-16 h-16 rounded-md bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                            <ShoppingBag className="w-8 h-8" />
                          </div>
                        </div>
                        <div className="ml-4 flex-1">
                          <h4 className="font-medium text-base text-gray-900 dark:text-white">{item.title}</h4>
                          <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                            <div className="flex items-center">
                              <Tag className="w-4 h-4 text-gray-500 dark:text-gray-400 mr-1" />
                              <span className="text-gray-700 dark:text-gray-300 truncate">
                                ₹{item.price?.toLocaleString() || 0} × {item.quantity || 1}
                              </span>
                            </div>
                            <div className="flex items-center">
                              <CreditCard className="w-4 h-4 text-gray-500 dark:text-gray-400 mr-1" />
                              <span className="text-gray-700 dark:text-gray-300 truncate">
                                ₹{item.total?.toLocaleString() || (item.price * item.quantity).toLocaleString() || 0}
                              </span>
                            </div>
                            <div className="flex items-center">
                              <User className="w-4 h-4 text-gray-500 dark:text-gray-400 mr-1" />
                              <span className="text-gray-700 dark:text-gray-300 truncate">
                                {item.sellerName || 'Unknown Seller'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Order Summary */}
                  <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-600 flex flex-col sm:flex-row justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400">Payment Method</span>
                      <span className="font-medium text-gray-900 dark:text-white mt-1 flex items-center">
                        <CreditCard className="w-4 h-4 mr-2 text-gray-500 dark:text-gray-400" />
                        Cash Payment
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400">Order Total</span>
                      <span className="font-semibold text-gray-900 dark:text-white mt-1 text-lg">
                      ₹{order.total?.toLocaleString() || '0'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="p-5 flex justify-end gap-3 border-t border-gray-200 dark:border-gray-600">
                  {order.status === 'pending' && (
                    <button
                      onClick={() => handleCancelOrder(order)}
                      disabled={processingAction === order.id}
                      className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                        processingAction === order.id
                          ? 'bg-red-300 dark:bg-red-800 text-gray-100 cursor-not-allowed'
                          : 'bg-red-600 hover:bg-red-700 text-white dark:bg-red-700 dark:hover:bg-red-600'
                      }`}
                    >
                      {processingAction === order.id ? (
                        <span className="flex items-center">
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Processing...
                        </span>
                      ) : (
                        <span className="flex items-center">
                          <XCircle className="w-4 h-4 mr-2" />
                          Cancel Order
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-800 rounded-xl p-12 text-center shadow-md border border-gray-200 dark:border-gray-700">
            <ShoppingBag className="w-16 h-16 mx-auto text-gray-400 dark:text-gray-500" />
            <h3 className="mt-4 text-xl font-medium text-gray-900 dark:text-white">No borrow history</h3>
            <p className="mt-2 text-gray-600 dark:text-gray-400">You haven't made any borrows yet.</p>
            <Link
              href="/products"
              className="mt-6 inline-block px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md text-sm font-medium transition-colors"
            >
              Browse Products
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}