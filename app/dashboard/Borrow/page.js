'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db, auth } from '../../utils/firebase';
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  doc,
  updateDoc,
  serverTimestamp,
  getDoc,
  addDoc
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RefreshCw,
  User,
  Package,
  X
} from 'lucide-react';

// Card Component
const RequestCard = ({
  request,
  formatDate,
  getStatusBadge,
  setCurrentRequestId,
  setShowApproveModal,
  setShowRejectModal,
  processingAction
}) => {
  const [buyerName, setBuyerName] = useState('Loading...');
  const [buyerDetails, setBuyerDetails] = useState({});
  const [productDetails, setProductDetails] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBuyerDetails = async () => {
      try {
        if (!request.userId) {
          setBuyerName('Unknown User');
          return;
        }
        const userDoc = await getDoc(doc(db, 'users', request.userId));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          setBuyerName(userData.name || userData.displayName || 'Unknown User');
          setBuyerDetails({
            email: userData.email || request.buyerEmail || 'No email provided',
            phone: userData.phone || 'No phone provided',
            college: userData.collegeName ? `${userData.collegeName} college` : 'No college information'
          });
        } else {
          setBuyerName('Unknown User');
        }
      } catch (error) {
        setBuyerName('Unknown User');
      }
    };

    const fetchProductDetails = async () => {
      if (request.items && Array.isArray(request.items)) {
        const details = await Promise.all(
          request.items.map(async (item) => {
            try {
              const productDoc = await getDoc(doc(db, 'products', item.productId));
              if (productDoc.exists()) {
                const productData = productDoc.data();
                return {
                  title: item.title || productData.title || productData.name || 'Unknown Product',
                  quantity: item.quantity,
                  price: item.price || productData.price || 'N/A',
                  image: productData.imageUrl || null,
                  category: productData.category || 'General',
                  type: item.type || 'borrow'
                };
              } else {
                return {
                  title: item.title || 'Unknown Product',
                  quantity: item.quantity,
                  price: item.price || 'N/A',
                  image: null,
                  category: 'Unknown',
                  type: item.type || 'borrow'
                };
              }
            } catch (error) {
              return {
                title: item.title || 'Unknown Product',
                quantity: item.quantity,
                price: item.price || 'N/A',
                image: null,
                category: 'Unknown',
                type: item.type || 'borrow'
              };
            }
          })
        );
        setProductDetails(details);
      } else {
        setProductDetails([]);
      }
      setLoading(false);
    };

    fetchBuyerDetails();
    fetchProductDetails();
  }, [request]);

  const getTitle = () => {
    switch (request.status) {
      case 'approved':
        return 'Order Approved';
      case 'rejected':
        return 'Order Rejected';
      default:
        return 'New Order Received';
    }
  };

  const config = {
    pending: {
      borderColor: 'border-yellow-400',
      bgGradient: 'from-yellow-500/5 to-yellow-600/10',
      shadowColor: 'shadow-yellow-900/10',
      icon: <Clock className="w-5 h-5" />
    },
    approved: {
      borderColor: 'border-emerald-400',
      bgGradient: 'from-emerald-500/5 to-emerald-600/10',
      shadowColor: 'shadow-emerald-900/10',
      icon: <CheckCircle className="w-5 h-5" />
    },
    rejected: {
      borderColor: 'border-rose-400',
      bgGradient: 'from-rose-500/5 to-rose-600/10',
      shadowColor: 'shadow-rose-900/10',
      icon: <XCircle className="w-5 h-5" />
    }
  }[request.status] || {
    borderColor: 'border-yellow-400',
    bgGradient: 'from-yellow-500/5 to-yellow-600/10',
    shadowColor: 'shadow-yellow-900/10',
    icon: <Clock className="w-5 h-5" />
  };

  if (loading) {
    return (
      <div className="rounded-2xl bg-gray-800 border border-gray-700 shadow-lg overflow-hidden h-[28rem] flex items-center justify-center">
        <div className="flex flex-col items-center">
          <div className="h-14 w-14 border-t-2 border-b-2 border-indigo-500 rounded-full animate-spin mb-3"></div>
          <p className="text-gray-400 animate-pulse">Loading details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl bg-gradient-to-br ${config.bgGradient} bg-gray-800 border ${config.borderColor} shadow-xl ${config.shadowColor} overflow-hidden h-[28rem] flex flex-col`}>
      {/* Card Header */}
      <div className="p-5 bg-gray-800/80 border-b border-gray-700/60">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-xl text-white truncate max-w-[70%]">{getTitle()}</h3>
          {getStatusBadge(request.status)}
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Clock className="h-4 w-4" />
          <span>{formatDate(request.timestamp)}</span>
        </div>
      </div>
      
      {/* Card Body */}
      <div className="p-5 flex-grow overflow-auto">
        {/* Buyer info with avatar */}
        <div className="flex items-center gap-4 mb-5 bg-gray-700/30 p-4 rounded-xl">
          <div className="h-14 w-14 rounded-full bg-gradient-to-br from-indigo-500/30 to-purple-600/30 flex items-center justify-center text-indigo-100 shadow-inner border border-indigo-400/20">
            <span className="text-xl font-bold">{(buyerName || 'U').charAt(0).toUpperCase()}</span>
          </div>
          <div className="flex-1">
            <p className="text-lg font-semibold text-white">{buyerName}</p>
            {request.status === 'approved' ? (
              <div className="text-sm text-gray-300 mt-1 space-y-1">
                <p className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-indigo-500/20 flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                  </span>
                  {buyerDetails.email}
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-indigo-500/20 flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                  </span>
                  {buyerDetails.phone}
                </p>
              </div>
            ) : (
              <p className="text-sm text-gray-300 mt-1 flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-indigo-500/20 flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                </span>
                {buyerDetails.email || request.buyerEmail || 'No email provided'}
              </p>
            )}
          </div>
        </div>
        
        {/* Order info - total and constant type */}
        <div className="flex justify-between items-center mb-5 bg-gray-700/30 p-3 rounded-xl">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center">
              <Package className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-300">Order Total</p>
              <p className="text-lg font-bold text-white">${request.total || 0}</p>
            </div>
          </div>
          <div className="bg-gray-800/70 px-3 py-1.5 rounded-lg text-sm text-gray-300 border border-gray-700/50">
            Borrow
          </div>
        </div>
        
        {/* Product details */}
        <div className="space-y-4">
          <h4 className="flex items-center gap-2 text-sm text-gray-300 font-semibold mb-1">
            <Package className="w-4 h-4 text-indigo-400" />
            <span>Items Requested</span>
          </h4>
          {productDetails.map((product, index) => (
            <div key={index} className="bg-gradient-to-r from-gray-700/40 to-gray-700/20 rounded-xl overflow-hidden">
              <div className="flex items-center gap-4 p-3">
                <div className="h-16 w-16 rounded-lg bg-gradient-to-br from-purple-600/30 to-purple-800/30 flex items-center justify-center shadow-lg overflow-hidden border border-purple-500/20">
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Package className="h-7 w-7 text-purple-300" />
                  )}
                </div>
                <div className="flex-1 overflow-hidden">
                  <div className="flex justify-between items-start">
                    <h5 className="font-semibold text-lg text-white truncate">
                      {product.title}
                    </h5>
                    <span className="px-2.5 py-1 bg-gray-700 text-gray-300 rounded-md text-sm font-medium ml-2">
                      × {product.quantity}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-sm font-medium text-emerald-400">₹{product.price}</span>
                    <span className="h-1 w-1 rounded-full bg-gray-500"></span>
                    <span className="text-xs px-2 py-1 rounded bg-gray-700/50 uppercase">
                      {product.type === 'borrow' ? 'Borrow' : 'borrow'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Approval/Rejection details */}
        {request.status === 'approved' && request.approvalNotes && (
          <div className="mt-4 bg-emerald-900/10 border border-emerald-700/30 text-emerald-300 rounded-xl p-3 text-sm">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle className="w-4 h-4" />
              <span className="font-medium">Approval Note</span>
            </div>
            <p>{request.approvalNotes}</p>
          </div>
        )}

        {request.status === 'rejected' && request.rejectionReason && (
          <div className="mt-4 bg-rose-900/10 border border-rose-700/30 text-rose-300 rounded-xl p-3 text-sm">
            <div className="flex items-center gap-2 mb-1">
              <XCircle className="w-4 h-4" />
              <span className="font-medium">Rejection Reason</span>
            </div>
            <p>{request.rejectionReason}</p>
          </div>
        )}
      </div>
      
      {/* Card Footer */}
      {request.status === 'pending' && (
        <div className="p-5 bg-gray-800/80 border-t border-gray-700/60">
          <div className="flex gap-3">
            <button
              className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white px-4 py-2.5 rounded-xl text-base font-medium flex-1 flex items-center justify-center shadow-lg shadow-emerald-700/20 transition-all transform hover:translate-y-[-1px]"
              onClick={() => { setCurrentRequestId(request.id); setShowApproveModal(true); }}
              disabled={processingAction}
            >
              <CheckCircle className="w-5 h-5 mr-2" />
              Approve Request
            </button>
            <button
              className="bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 text-white px-4 py-2.5 rounded-xl text-base font-medium flex-1 flex items-center justify-center shadow-lg shadow-rose-700/20 transition-all transform hover:translate-y-[-1px]"
              onClick={() => { setCurrentRequestId(request.id); setShowRejectModal(true); }}
              disabled={processingAction}
            >
              <XCircle className="w-5 h-5 mr-2" />
              Reject Request
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default function ManageBorrowRequestsPage() {
  const [borrowRequests, setBorrowRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('pending');
  const [refreshing, setRefreshing] = useState(false);
  const [sortOption, setSortOption] = useState('newest');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [currentRequestId, setCurrentRequestId] = useState(null);
  const [processingAction, setProcessingAction] = useState(false);
  const [requestStats, setRequestStats] = useState({ pending: 0, approved: 0, rejected: 0 });
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        router.push('/login');
        return;
      }
      setUser(currentUser);
      fetchOrderRequests(currentUser.uid);
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    const stats = borrowRequests.reduce(
      (acc, req) => {
        acc[req.status] = (acc[req.status] || 0) + 1;
        return acc;
      },
      { pending: 0, approved: 0, rejected: 0 }
    );
    setRequestStats(stats);
  }, [borrowRequests]);

  const fetchOrderRequests = async (userId) => {
    setRefreshing(true);
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (!userDoc.exists()) {
        setError('User document not found.');
        setLoading(false);
        setRefreshing(false);
        return;
      }
      const userData = userDoc.data();
      const sellerIds = [userId];
      if (userData.sellerIds && Array.isArray(userData.sellerIds)) {
        sellerIds.push(...userData.sellerIds);
      }
      const q = query(
        collection(db, 'orders'),
        where('sellerIds', 'array-contains-any', sellerIds),
        orderBy('timestamp', 'desc')
      );
      const snapshot = await getDocs(q);
      const requests = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      }));
      setBorrowRequests(requests);
    } catch (err) {
      setError('Failed to load order requests.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleApprove = async () => {
    setProcessingAction(true);
    try {
      // First, get the order document to access the items
      const orderDoc = await getDoc(doc(db, 'orders', currentRequestId));
      if (!orderDoc.exists()) {
        throw new Error('Order not found');
      }
      
      const orderData = orderDoc.data();
      const items = orderData.items || [];
      
      // Update order status
      await updateDoc(doc(db, 'orders', currentRequestId), {
        status: 'approved',
        approvalNotes: approvalNotes.trim(),
        updatedAt: serverTimestamp()
      });
      
      // Process each item in the order and decrease product quantities
      const updatePromises = items.map(async (item) => {
        if (!item.productId) return;
        
        const productRef = doc(db, 'products', item.productId);
        
        // Get current product data
        const productDoc = await getDoc(productRef);
        if (!productDoc.exists()) return;
        
        const currentProduct = productDoc.data();
        const currentQuantity = currentProduct.quantity || 0;
        const orderQuantity = item.quantity || 1;
        
        // Calculate new quantity, ensuring it doesn't go below zero
        const newQuantity = Math.max(0, currentQuantity - orderQuantity);
        
        // Update the product with new quantity
        return updateDoc(productRef, {
          quantity: newQuantity,
          // Set available to false if quantity becomes 0
          available: newQuantity > 0
        });
      });
      
      // Wait for all product updates to complete
      await Promise.all(updatePromises);
      
      // Update local state to reflect changes
      setBorrowRequests(prev =>
        prev.map(req =>
          req.id === currentRequestId
            ? { ...req, status: 'approved', approvalNotes: approvalNotes.trim() }
            : req
        )
      );
      
      setShowApproveModal(false);
      setApprovalNotes('');
      
      // Create notification for the user
      if (orderData.userId) {
        const notificationData = {
          userId: orderData.userId,
          type: 'order-approved',
          orderId: currentRequestId,
          message: 'Your order has been approved',
          timestamp: serverTimestamp(),
          read: false
        };
        
        try {
          await addDoc(collection(db, 'notifications'), notificationData);
        } catch (nError) {
          // Silently fail notification addition if error occurs
          // No need to interrupt the main flow
        }
      }
      
    } catch (err) {
      setError('Failed to approve request: ' + err.message);
    } finally {
      setProcessingAction(false);
    }
  };

  const handleReject = async () => {
    setProcessingAction(true);
    try {
      await updateDoc(doc(db, 'orders', currentRequestId), {
        status: 'rejected',
        rejectionReason: rejectionReason.trim(),
        updatedAt: serverTimestamp()
      });
      setBorrowRequests(prev =>
        prev.map(req =>
          req.id === currentRequestId
            ? { ...req, status: 'rejected', rejectionReason: rejectionReason.trim() }
            : req
        )
      );
      setShowRejectModal(false);
      setRejectionReason('');
      const requestDoc = await getDoc(doc(db, 'orders', currentRequestId));
      if (requestDoc.exists()) {
        const requestData = requestDoc.data();
        if (requestData.userId) {
          const notificationData = {
            userId: requestData.userId,
            type: 'order-rejected',
            orderId: currentRequestId,
            message: 'Your order has been rejected',
            timestamp: serverTimestamp(),
            read: false
          };
          try {
            await addDoc(collection(db, 'notifications'), notificationData);
          } catch (nError) {
            // Silently fail notification addition if error occurs.
          }
        }
      }
    } catch (err) {
      setError('Failed to reject request.');
    } finally {
      setProcessingAction(false);
    }
  };

  const getStatusBadge = (status) => {
    const badgeClasses = {
      pending: 'bg-yellow-400/10 text-yellow-400',
      approved: 'bg-green-400/10 text-green-400',
      rejected: 'bg-red-400/10 text-red-400'
    };
    const text = status.charAt(0).toUpperCase() + status.slice(1);
    let icon;
    if (status === 'pending') icon = <Clock className="w-3 h-3 mr-1" />;
    else if (status === 'approved') icon = <CheckCircle className="w-3 h-3 mr-1" />;
    else icon = <XCircle className="w-3 h-3 mr-1" />;
    return (
      <span className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center ${badgeClasses[status]}`}>
        {icon}
        {text}
      </span>
    );
  };

  const formatDate = (timestamp) => {
    try {
      if (!timestamp) return 'No date';
      const date = timestamp.toDate();
      return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(date);
    } catch (err) {
      return 'Invalid date';
    }
  };

  const filteredRequests = borrowRequests
    .filter(req => req.status === activeTab)
    .sort((a, b) => {
      if (!a.timestamp || !b.timestamp) return 0;
      return sortOption === 'newest'
        ? (b.timestamp.toMillis ? b.timestamp.toMillis() : 0) - (a.timestamp.toMillis ? a.timestamp.toMillis() : 0)
        : (a.timestamp.toMillis ? a.timestamp.toMillis() : 0) - (b.timestamp.toMillis ? b.timestamp.toMillis() : 0);
    });

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="flex flex-col items-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600 mb-3"></div>
        <p className="text-gray-400">Loading your orders...</p>
      </div>
    </div>
  );

  return (
    <>
      <div className="bg-gray-800 rounded-xl p-4 mb-6 shadow-md border border-gray-700/50">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex space-x-2">
            {['pending', 'approved', 'rejected'].map(tab => (
              <button
                key={tab}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  activeTab === tab
                    ? 'bg-gradient-to-r from-indigo-500 to-indigo-700 text-white shadow-md'
                    : 'text-gray-300 hover:bg-gray-700/50'
                }`}
                onClick={() => setActiveTab(tab)}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-gray-700/50">
                  {requestStats[tab] || 0}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="bg-gray-700 border border-gray-600 text-gray-200 py-1.5 px-3 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
            <button
              onClick={() => user && fetchOrderRequests(user.uid)}
              disabled={refreshing}
              className="p-2 text-gray-200 bg-gray-700 rounded-md hover:bg-gray-600 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredRequests.length > 0 ? (
          filteredRequests.map(request => (
            <RequestCard
              key={request.id}
              request={request}
              formatDate={formatDate}
              getStatusBadge={getStatusBadge}
              setCurrentRequestId={setCurrentRequestId}
              setShowApproveModal={setShowApproveModal}
              setShowRejectModal={setShowRejectModal}
              processingAction={processingAction}
            />
          ))
        ) : (
          <div className="col-span-2 bg-gray-800/50 rounded-xl border border-gray-700/50 p-8 text-center">
            <div className="flex flex-col items-center justify-center text-gray-400">
              <Package className="h-12 w-12 mb-3 opacity-30" />
              <p className="text-lg">No {activeTab} orders found.</p>
              <p className="text-sm mt-1">When you receive {activeTab} orders, they'll appear here.</p>
            </div>
          </div>
        )}
      </div>

      {/* Approve Modal */}
      {showApproveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-70 overflow-y-auto h-full w-full flex items-center justify-center z-50">
          <div className="relative mx-auto p-5 border border-gray-700 w-96 shadow-2xl rounded-lg bg-gray-800">
            <div className="mt-3">
              <h3 className="text-xl leading-6 font-medium text-gray-100 mb-2">Approve Order</h3>
              <div className="px-3 py-4">
                <textarea
                  className="w-full bg-gray-700 border border-gray-600 text-gray-100 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Add approval notes (optional)"
                  value={approvalNotes}
                  rows={4}
                  onChange={e => setApprovalNotes(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-3 px-3 py-3">
                <button
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-md transition-colors"
                  onClick={() => setShowApproveModal(false)}
                >
                  Cancel
                </button>
                <button
                  className="px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-md flex items-center"
                  disabled={processingAction}
                  onClick={handleApprove}
                >
                  {processingAction ? (
                    <div className="w-5 h-5 border-t-2 border-b-2 border-white rounded-full animate-spin mr-2"></div>
                  ) : (
                    <CheckCircle className="w-5 h-5 mr-2" />
                  )}
                  Approve
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-70 overflow-y-auto h-full w-full flex items-center justify-center z-50">
          <div className="relative mx-auto p-5 border border-gray-700 w-96 shadow-2xl rounded-lg bg-gray-800">
            <div className="mt-3">
              <h3 className="text-xl leading-6 font-medium text-gray-100 mb-2">Reject Order</h3>
              <div className="px-3 py-4">
                <textarea
                  className="w-full bg-gray-700 border border-gray-600 text-gray-100 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  placeholder="Please provide a reason for rejection"
                  value={rejectionReason}
                  rows={4}
                  onChange={e => setRejectionReason(e.target.value)}
                  required
                />
              </div>
              <div className="flex justify-end gap-3 px-3 py-3">
                <button
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-md transition-colors"
                  onClick={() => setShowRejectModal(false)}
                >
                  Cancel
                </button>
                <button
                  className="px-4 py-2 bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 text-white rounded-md flex items-center"
                  disabled={processingAction || !rejectionReason.trim()}
                  onClick={handleReject}
                >
                  {processingAction ? (
                    <div className="w-5 h-5 border-t-2 border-b-2 border-white rounded-full animate-spin mr-2"></div>
                  ) : (
                    <XCircle className="w-5 h-5 mr-2" />
                  )}
                  Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Error Toast */}
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg flex items-center animate-fade-in-up">
          <AlertTriangle className="w-5 h-5 mr-2" />
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-3 hover:bg-red-600 p-1 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}