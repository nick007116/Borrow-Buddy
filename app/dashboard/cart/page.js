'use client';

import { useState, useEffect } from 'react';
import { Minus, Plus, ArrowLeft, ShoppingBag, Shield, Trash2, Check, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { auth, db } from '../../utils/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { 
  getDatabase, 
  ref as dbRef, 
  onValue, 
  remove, 
  update as firebaseUpdate 
} from 'firebase/database';
import { 
  doc, 
  getDoc, 
  addDoc, 
  collection, 
  serverTimestamp 
} from 'firebase/firestore';

export default function CartPage() {
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState({});
  const [processingOrder, setProcessingOrder] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, user => {
      if (!user) {
        setLoading(false);
        return;
      }
      const dbRT = getDatabase();
      const cartRef = dbRef(dbRT, `carts/${user.uid}`);
      const unsubscribeCart = onValue(cartRef, async (snapshot) => {
        const data = snapshot.val();
        if (data) {
          const items = Object.keys(data).map(key => ({
            ...data[key],
            id: key
          }));

       /* In the useEffect function where you enrich cart items */
const enrichedItems = await Promise.all(
  items.map(async (item) => {
    try {
      const docRef = doc(db, 'products', item.productId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const productData = docSnap.data();

        // Fetch seller information from the 'users' collection
        let sellerName = 'Unknown Seller';
        try {
          const userDocRef = doc(db, 'users', productData.sellerId);
          const userDocSnap = await getDoc(userDocRef);
          if (userDocSnap.exists()) {
            sellerName = userDocSnap.data().name || userDocSnap.data().displayName || 'Unknown Seller';
          }
        } catch (userError) {
          console.error("Error fetching seller name:", userError);
        }

        return {
          ...item,
          title: productData.name || 'Unnamed Product',
          image: productData.imageUrl || '/images/placeholder.jpg',
          profilePic: productData.profilePic,
          quantity: productData.quantity || 0, // Changed default to 0 instead of 99
          sellerId: productData.sellerId || 'unknown', // store seller ID for orders
          sellerName: sellerName, // Store seller name
          isBorrowable: productData.isBorrowable || false, // Check if product is borrowable
          borrowPrice: productData.borrowPrice || 0, // Get borrow price if applicable
          // item.price remains for borrow items
        };
      }
      return {
        ...item,
        title: item.title || item.productName || 'Unnamed Product',
        image: item.image || '/images/placeholder.jpg',
        quantity: item.quantity || 0, // Changed default to 0 instead of 99
        sellerId: item.sellerId || 'unknown',
        isBorrowable: false
      };
    } catch (error) {
      console.error("Error fetching product details:", error);
      return {
        ...item,
        title: 'Error fetching title',
        image: '/images/placeholder.jpg',
        quantity: 0,
        sellerId: 'unknown',
        isBorrowable: false
      };
    }
  })
);
          setCartItems(enrichedItems);
          
          // Initialize all items as deselected
          const initialSelection = {};
          enrichedItems.forEach(item => {
            initialSelection[item.id] = false;
          });
          setSelectedItems(initialSelection);
        } else {
          setCartItems([]);
          setSelectedItems({});
        }
        setLoading(false);
      });
      return () => unsubscribeCart();
    });

    return () => unsubscribeAuth();
  }, []);

  // Toggle item selection
const toggleItemSelection = (id) => {
  const item = cartItems.find(item => item.id === id);
  // Only allow selection if item has quantity > 0
  if (item && item.quantity > 0) {
    setSelectedItems(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  }
};

// Select all items (only those that are available)
const selectAllItems = () => {
  const allSelected = {};
  cartItems.forEach(item => {
    // Only select items that have quantity > 0
    if (item.quantity > 0) {
      allSelected[item.id] = true;
    } else {
      // Keep sold out items unselected
      allSelected[item.id] = false;
    }
  });
  setSelectedItems(allSelected);
};

  // Deselect all items
  const deselectAllItems = () => {
    const allDeselected = {};
    cartItems.forEach(item => {
      allDeselected[item.id] = false;
    });
    setSelectedItems(allDeselected);
  };

  // Updated updateQuantity to respect quantity limits
  const updateQuantity = async (id, change) => {
    setCartItems(items => {
      return items.map(item => {
        if (item.id === id) {
          const currentStock = item.stock || 1;
          // Prevent increasing if already at or above available quantity
          if (change > 0 && currentStock >= item.quantity) {
            return item;
          }
          const newStock = Math.max(1, currentStock + change);
          return { ...item, stock: newStock };
        }
        return item;
      });
    });

    const user = auth.currentUser;
    if (!user) return;
    const dbRT = getDatabase();
    const itemRef = dbRef(dbRT, `carts/${user.uid}/${id}`);
    const item = cartItems.find(item => item.id === id);
    if (!item) return;
    const currentStock = item.stock || 1;
    // If trying to increase beyond quantity, do not update firebase
    if (change > 0 && currentStock >= item.quantity) {
      return;
    }
    const newStock = Math.max(1, currentStock + change);
    try {
      await firebaseUpdate(itemRef, { stock: newStock });
    } catch (error) {
      console.error("Error updating stock in cart:", error);
      // revert back in case of error
      setCartItems(prevItems =>
        prevItems.map(item =>
          item.id === id ? { ...item, stock: currentStock } : item
        )
      );
    }
  };

  const removeItem = async (id) => {
    const removedItem = cartItems.find(item => item.id === id);
    setCartItems(items => items.filter(item => item.id !== id));
    // Also remove from selection
    setSelectedItems(prev => {
      const updated = {...prev};
      delete updated[id];
      return updated;
    });
    
    const user = auth.currentUser;
    if (user) {
      const dbRT = getDatabase();
      const itemRef = dbRef(dbRT, `carts/${user.uid}/${id}`);
      try {
        await remove(itemRef);
        console.log(`Item ${id} removed from cart.`);
      } catch (error) {
        console.error("Error removing item from cart:", error);
        setCartItems(prevItems => [...prevItems, removedItem]);
      }
    }
  };

  // Calculate totals only for selected items
  const subtotal = cartItems.reduce((sum, item) => {
    if (selectedItems[item.id]) {
      // For borrowable items, use item.price; for borrowable items, price is not used for total
      return sum + (item.price || 0) * (item.stock || 1);
    }
    return sum;
  }, 0);
  
  const total = subtotal;
  const selectedCount = Object.values(selectedItems).filter(Boolean).length;

  // Show confirmation before buying
  const handleBuyClick = () => {
    if (selectedCount === 0) {
      alert('Please select at least one item to borrow');
      return;
    }
    setShowConfirmation(true);
  };

  // Create consolidated order document with all required information
  const handleBuyNow = async () => {
    setShowConfirmation(false);
    
    const user = auth.currentUser;
    if (!user) {
      alert('Please log in to complete your borrow');
      router.push('/login');
      return;
    }

    try {
      setProcessingOrder(true);

      // Get selected items details
      const itemsToBuy = cartItems.filter(item => selectedItems[item.id]);
      
      // Separate regular borrow items and borrowable items
      const regularItems = itemsToBuy.filter(item => !item.isBorrowable);
      const borrowableItems = itemsToBuy.filter(item => item.isBorrowable);
      
      // Create clean item data for regular items
      const cleanItemsData = regularItems.map(item => ({
        productId: item.productId,
        title: item.title || 'Unknown Product',
        price: item.price || 0,
        quantity: item.stock || 1,
        sellerId: item.sellerId || 'unknown',
        sellerName: item.sellerName || 'Unknown Seller',
        total: item.price * (item.stock || 1),
        type: 'borrow'
      }));
      
      // Create clean data for borrowable items
      const cleanBorrowItemsData = borrowableItems.map(item => {
        // Default to 7 days borrow period if not specified
        const borrowPeriod = item.borrowPeriod || 7;
        
        // Create start and end dates
        const startDate = new Date();
        const endDate = new Date();
        endDate.setDate(endDate.getDate() + borrowPeriod);
        
        return {
          productId: item.productId,
          title: item.title || 'Unknown Product',
          price: item.borrowPrice || item.price || 0,
          sellerId: item.sellerId || 'unknown',
          sellerName: item.sellerName || 'Unknown Seller',
          borrowPeriod: borrowPeriod,
          startDate: startDate,
          endDate: endDate,
          status: 'pending',
          type: 'borrow'
        };
      });
      
      // Combine all items into one array
      const allItems = [...cleanItemsData, ...cleanBorrowItemsData];
      
      // Group items by seller for easier access
      const sellerItems = {};
      allItems.forEach(item => {
        if (!sellerItems[item.sellerId]) {
          sellerItems[item.sellerId] = [];
        }
        sellerItems[item.sellerId].push(item);
      });
      
      // Build the order document data.
      // Note: The orderType field is included only if there are borrowable items.
      const orderData = {
        userId: user.uid,
        buyerEmail: user.email || 'No email provided',
        timestamp: serverTimestamp(),
        status: 'pending',
        
        // Items info
        items: allItems,
        regularItemsCount: regularItems.length,
        borrowItemsCount: borrowableItems.length,
        
        // Financial info
        total: regularItems.reduce((sum, item) => sum + (item.price * (item.stock || 1)), 0),
        
        // Seller info for notifications
        sellerIds: Object.keys(sellerItems),
        
        // Metadata
        notificationsCreated: true,
        
        // Include orderType only when there are borrowable items
        ...(borrowableItems.length > 0 && {
          orderType: regularItems.length > 0 ? 'mixed' : 'borrow-only'
        }),
        
        // Flag that this is a main order document
        isMainOrder: true,
        
        // Notifications info (embedded in the same document)
        notifications: Object.keys(sellerItems).map(sellerId => ({
          userId: sellerId,
          message: `New order with ${sellerItems[sellerId].length} item(s)`,
          read: false,
          items: sellerItems[sellerId].map(item => ({
            productId: item.productId,
            title: item.title,
            quantity: item.quantity || 1,
            type: item.type
          }))
        })),
        
        // Additional fields for borrowable items if any
        ...(borrowableItems.length > 0 && {
          hasBorrowRequests: true,
          borrowRequests: cleanBorrowItemsData.map(item => ({
            productId: item.productId,
            productName: item.title,
            requesterId: user.uid,
            requesterEmail: user.email,
            ownerId: item.sellerId,
            requestDate: serverTimestamp(),
            status: 'pending',
            borrowPeriod: item.borrowPeriod,
            price: item.price,
            message: `Borrow request from cart borrow. Duration: ${item.borrowPeriod} days`,
            startDate: item.startDate,
            endDate: item.endDate
          }))
        })
      };

      const orderRef = await addDoc(collection(db, 'orders'), orderData);

      // Remove all borrowd items from cart
      const dbRT = getDatabase();
      for (const item of itemsToBuy) {
        const itemRef = dbRef(dbRT, `carts/${user.uid}/${item.id}`);
        await remove(itemRef);
      }

      // Show success message
      setShowSuccess(true);
      
      // After 2 seconds, redirect to appropriate page
      setTimeout(() => {
        if (borrowableItems.length > 0 && regularItems.length === 0) {
          // If only borrowable items, redirect to borrow requests
          router.push('/dashboard/Borrow');
        } else {
          // Otherwise redirect to orders where they can see both types
          router.push('/dashboard/orders');
        }
      }, 2000);

    } catch (error) {
      console.error("Error processing order:", error);
      alert('There was a problem processing your order. Please try again.');
    } finally {
      setProcessingOrder(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header with back icon */}
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center text-indigo-600 hover:text-indigo-700 transition-colors">
          <ArrowLeft className="w-5 h-5 mr-2" />
          <span>Back</span>
        </Link>
        
        {cartItems.length > 0 && (
          <div className="flex items-center space-x-4 text-sm">
            <button 
              onClick={selectAllItems}
              className="text-indigo-600 hover:text-indigo-800 font-medium"
            >
              Select All
            </button>
            <button 
              onClick={deselectAllItems}
              className="text-gray-500 hover:text-gray-700 font-medium"
            >
              Deselect All
            </button>
          </div>
        )}
      </div>

      {cartItems.length === 0 ? (
        <div className="text-center py-16 space-y-4">
          <ShoppingBag className="w-16 h-16 mx-auto text-gray-400" />
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-white">Your cart is empty</h2>
          <p className="text-gray-500 dark:text-gray-400">Looks like you haven't added any items yet.</p>
          <Link
            href="/dashboard"
            className="inline-block px-6 py-3 bg-indigo-600 text-white rounded-2xl hover:bg-indigo-700 transition-colors"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-2 space-y-4">
{/* In the JSX where you render each cart item */}
{cartItems.map((item) => (
  <div
    key={item.id}
    className={`bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-xl hover:shadow-2xl transition-all animate-slideInRight ${
      selectedItems[item.id] ? 'ring-2 ring-indigo-500' : ''
    }`}
  >
    <div className="flex items-center space-x-6">
      {/* Selection checkbox - disable it if item quantity is 0 */}
      <div 
        onClick={() => item.quantity > 0 && toggleItemSelection(item.id)}
        className={`w-6 h-6 rounded-full flex items-center justify-center ${
          item.quantity > 0 ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
        } transition-colors ${
          selectedItems[item.id] 
            ? 'bg-indigo-600 text-white' 
            : 'bg-gray-200 dark:bg-gray-600'
        }`}
      >
        {selectedItems[item.id] && <Check className="w-4 h-4" />}
      </div>
      
      {/* Rest of item content */}
      <div className="w-28 h-28 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-700">
        <img
          src={item.image || '/images/placeholder.jpg'}
          alt={item.title || item.productName || 'Product'}
          className="w-full h-full object-cover"
          onError={(e) => {
            e.target.src = '/images/placeholder.jpg';
          }}
        />
      </div>
      <div className="flex-1">
        <div className="flex items-center">
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
            {item.title || item.productName || 'Unnamed Product'}
          </h3>
          {item.isBorrowable && (
            <span className="ml-2 px-2 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-300 text-xs font-medium rounded-full">
              Borrowable
            </span>
          )}
          {item.quantity === 0 && (
            <span className="ml-2 px-2 py-1 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300 text-xs font-medium rounded-full">
              Sold Out
            </span>
          )}
        </div>
        <p className="text-gray-500 dark:text-gray-400 mb-2">₹{item.price ? item.price.toLocaleString() : '0'}</p>
        <p className="text-gray-500 dark:text-gray-400 mb-4">Seller: {item.sellerName}</p>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-3 bg-gray-50 dark:bg-gray-700 rounded-full p-2 shadow-inner">
            <button
              onClick={() => updateQuantity(item.id, -1)}
              disabled={item.quantity === 0}
              className={`p-1 rounded-full ${
                item.quantity > 0 
                  ? 'hover:bg-gray-200 dark:hover:bg-gray-600' 
                  : 'opacity-50 cursor-not-allowed'
              } transition-colors`}
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-10 text-center">{item.stock || 1}</span>
            <button
              onClick={() => updateQuantity(item.id, 1)}
              disabled={item.quantity === 0 || (item.stock || 1) >= item.quantity}
              className={`p-1 rounded-full ${
                item.quantity > 0 && (item.stock || 1) < item.quantity
                  ? 'hover:bg-gray-200 dark:hover:bg-gray-600' 
                  : 'opacity-50 cursor-not-allowed'
              } transition-colors`}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={() => removeItem(item.id)}
            className="flex items-center text-red-500 hover:text-red-600 transition-colors"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div className="text-2xl font-bold text-gray-900 dark:text-white">
        ₹{item.price ? (item.price * (item.stock || 1)).toLocaleString() : '0'}
      </div>
    </div>
    <div className="mt-3 text-sm text-gray-500 dark:text-gray-400">
      {item.quantity > 0 ? `Available: ${item.quantity}` : "Sold Out"}
    </div>
  </div>
))}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 shadow-xl sticky top-8 animate-slideInLeft">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                Order Summary
              </h3>
              
              <div className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                {selectedCount} of {cartItems.length} items selected
              </div>
              
              <div className="space-y-4 text-gray-600 dark:text-gray-300 text-lg">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>₹{subtotal.toLocaleString()}</span>
                </div>
                
                <div className="border-t pt-4 mt-4">
                  <div className="flex justify-between font-bold text-gray-900 dark:text-white">
                    <span>Total</span>
                    <span>₹{total.toLocaleString()}</span>
                  </div>
                </div>
              </div>
              
              <button 
                onClick={handleBuyClick}
                disabled={selectedCount === 0 || processingOrder}
                className={`w-full mt-8 px-8 py-4 rounded-2xl transition-all transform active:scale-95 font-medium shadow-lg flex items-center justify-center ${
                  selectedCount > 0 && !processingOrder
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white' 
                    : 'bg-gray-300 cursor-not-allowed text-gray-500'
                }`}
              >
                {processingOrder ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white mr-3"></div>
                    Processing...
                  </>
                ) : (
                  `Buy Now (${selectedCount})`
                )}
              </button>

              {/* Trust Badge */}
              <div className="mt-8 space-y-4">
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                  <Shield className="w-5 h-5 mr-2" />
                  <span>Secure Payment</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Order Confirmation Modal */}
      {showConfirmation && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 w-full max-w-lg shadow-xl animate-scaleIn">
            <div className="flex items-start justify-between mb-6">
              <div className="flex items-center">
                <AlertTriangle className="w-8 h-8 text-amber-500 mr-3" />
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Confirm borrow
                </h3>
              </div>
              <button 
                onClick={() => setShowConfirmation(false)} 
                className="p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4 text-gray-700 dark:text-gray-300">
              <p>Before you continue with your borrow, please confirm that you agree with the following:</p>
              
              <ul className="list-disc pl-5 space-y-2">
                <li>You have verified all items and quantities in your cart</li>
                <li>You understand that returns are subject to seller's policy</li>
                <li>Payment will be made during delivery (Cash on Delivery)</li>
                <li>Your order may take 3-5 business days to process</li>
                {cartItems.some(item => item.isBorrowable && selectedItems[item.id]) && (
                  <li className="text-indigo-600 dark:text-indigo-400 font-medium">
                    Borrowable items will be processed as borrow requests and require owner approval
                  </li>
                )}
              </ul>
              
              <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800 mt-4">
                <p className="text-amber-800 dark:text-amber-300 text-sm">
                  By clicking "Confirm borrow", you agree to the terms and conditions of this sale.
                </p>
              </div>
            </div>

            <div className="mt-8 flex space-x-4">
              <button
                onClick={() => setShowConfirmation(false)}
                className="flex-1 py-3 px-4 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 rounded-xl text-gray-800 dark:text-gray-200 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleBuyNow}
                className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium"
              >
                Confirm borrow
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Message Modal */}
      {showSuccess && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 w-full max-w-md text-center shadow-xl animate-scaleIn">
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-2">
                <CheckCircle2 className="w-10 h-10 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white">
                Order Placed Successfully!
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                Your order has been processed and will be delivered soon.
              </p>
              <div className="animate-pulse mt-2">
                <p className="text-indigo-600 dark:text-indigo-400 font-medium">
                  Redirecting to your orders...
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add animations */}
      <style jsx global>{`
        @keyframes scaleIn {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .animate-scaleIn {
          animation: scaleIn 0.2s ease-out forwards;
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out forwards;
        }
        @keyframes slideInRight {
          from { transform: translateX(20px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .animate-slideInRight {
          animation: slideInRight 0.3s ease-out forwards;
        }
        @keyframes slideInLeft {
          from { transform: translateX(-20px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .animate-slideInLeft {
          animation: slideInLeft 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}