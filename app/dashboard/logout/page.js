'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { auth, db } from '../../utils/firebase';
import { signOut } from 'firebase/auth';
import { Loader2, LogOut } from 'lucide-react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import Link from 'next/link';

export default function LogoutPage() {
  const router = useRouter();

  useEffect(() => {
    const performLogout = async () => {
      try {
        // Get current user before signing out to track last logout time
        const currentUser = auth.currentUser;
        
        if (currentUser) {
          // Update user's last logout timestamp in Firestore
          try {
            const userRef = doc(db, 'users', currentUser.uid);
            await updateDoc(userRef, {
              lastLogout: serverTimestamp(),
              isOnline: false
            });
          } catch (err) {
            console.error('Error updating logout status:', err);
          }
        }
        
        // Revoke tokens and sign out
        await auth.currentUser?.getIdToken(true);  // Force token refresh before logout
        await signOut(auth);
        
        // Clear browser storage
        localStorage.clear();
        sessionStorage.clear();
        
        // Clear cookies
        document.cookie.split(";").forEach((c) => {
          document.cookie = c
            .replace(/^ +/, "")
            .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
        });
        
        // Additional security: Clear any sensitive data from IndexedDB
        const DBDeleteRequest = window.indexedDB.deleteDatabase('firebaseLocalStorageDb');
        DBDeleteRequest.onerror = (event) => {
          console.error("Error deleting IndexedDB");
        };

        // Redirect after a delay to show the logout animation
        setTimeout(() => {
          window.location.href = '/login'; // Using window.location for a hard redirect
        }, 2500);
        
      } catch (error) {
        console.error('Error signing out:', error);
        // Redirect even if there's an error
        setTimeout(() => {
          window.location.href = '/login'; // Using window.location for a hard redirect
        }, 2500);
      }
    };
    
    performLogout();
  }, []);

  return (
    <div className="flex flex-col items-center justify-center h-screen">
      <div className="bg-gray-800/40 backdrop-blur-xl border border-gray-700/50 p-8 rounded-xl shadow-2xl text-center max-w-md w-full">
        <LogOut className="w-16 h-16 text-indigo-400 mx-auto mb-6" />
        <div className="flex justify-center mb-6">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
        </div>
        <h1 className="text-2xl font-bold text-white mb-4">Securely Signing Out</h1>
        <p className="text-gray-300 mb-6">Please wait while we clear your session data...</p>
        
        <div className="w-full bg-gray-700/50 rounded-full h-2.5 mb-8">
          <div className="bg-indigo-600 h-2.5 rounded-full animate-progressBar"></div>
        </div>
        
        <Link 
          href="/"
          className="inline-block mt-4 text-indigo-400 hover:text-indigo-300 transition-colors"
        >
          Return to Home Page
        </Link>
      </div>
      
      {/* Add animation for the progress bar */}
      <style jsx global>{`
        @keyframes progressBar {
          0% { width: 5%; }
          50% { width: 70%; }
          100% { width: 100%; }
        }
        .animate-progressBar {
          animation: progressBar 2.4s ease-in-out forwards;
        }
      `}</style>
    </div>
  );
}