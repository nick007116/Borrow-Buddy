'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import PageTransition from '../components/PageTransition';
import { auth, db } from '../utils/firebase';
import { 
  createUserWithEmailAndPassword, 
  sendEmailVerification 
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';

export default function SignUp() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    collegeName: '',
    email: '',
    password: '',
    phone: '', // Added phone number field
  });
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [popup, setPopup] = useState('');

  // Polling effect to reload the user and check for email verification
  useEffect(() => {
    let interval;
    if (verifying && currentUser) {
      interval = setInterval(async () => {
        await currentUser.reload();
        const user = auth.currentUser;
        if (user.emailVerified) {
          // Once verified, store additional user data in Firestore
          await setDoc(doc(db, 'users', user.uid), {
            name: formData.name,
            collegeName: formData.collegeName,
            email: formData.email,
            phone: formData.phone, // Store phone number
            createdAt: new Date().toISOString(),
            emailVerified: true
          });
          clearInterval(interval);
          // Show popup instead of alert
          setPopup('Email verified. Redirecting to login...');
          setTimeout(() => {
            router.push('/login');
          }, 3000);
        }
      }, 5000); // poll every 5 seconds
    }
    return () => interval && clearInterval(interval);
  }, [verifying, currentUser, formData, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      // Create user with email & password
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        formData.email,
        formData.password
      );

      // Send verification email
      await sendEmailVerification(userCredential.user);

      // Show a loading screen and begin polling until verified
      setCurrentUser(userCredential.user);
      setVerifying(true);
    } catch (err) {
      console.error('Registration error:', err);
      setError(
        err.code === 'auth/email-already-in-use'
          ? 'Email already registered. Please use a different email.'
          : 'Registration failed. Please try again.'
      );
    }
  };

  // If verifying, show a loading screen with optional popup
  if (verifying) {
    return (
      <PageTransition>
        <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 relative">
          <h2 className="text-3xl font-bold text-gray-100 mb-4">
            Verifying Your Email...
          </h2>
          <p className="text-gray-300">
            Please check your inbox and follow the verification link.
          </p>
          <p className="mt-2 text-gray-400 text-sm">
            This may take up to a minute.
          </p>
          {popup && (
            <div className="mt-4 px-4 py-2 bg-green-600 text-white rounded shadow-lg">
              {popup}
            </div>
          )}
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="min-h-screen flex items-center justify-center px-4 py-10 relative overflow-hidden">
        {/* Background Gradients */}
        <div className="absolute top-[-100px] left-[-100px] w-[400px] h-[400px] rounded-full bg-purple-500/30 blur-[100px]" />
        <div className="absolute bottom-[-100px] right-[-100px] w-[400px] h-[400px] rounded-full bg-indigo-500/30 blur-[100px]" />

        {/* Main Card */}
        <div className="max-w-md w-full p-8 rounded-xl backdrop-blur-xl bg-gray-800/40 border border-gray-700/50 shadow-2xl relative z-10">
          {/* Back Button */}
          <Link
            href="/"
            className="absolute top-4 left-4 text-gray-300 transition-colors hover:bg-gray-700 hover:text-white p-2 rounded"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M10 19l-7-7m0 0l7-7m-7 7h18" 
              />
            </svg>
          </Link>

          <div className="text-center">
            <h2 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 text-transparent bg-clip-text">
              Create Account
            </h2>
            <p className="mt-2 text-gray-300">Register for a new account</p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500 text-red-400 px-4 py-3 rounded mt-4">
              {error}
            </div>
          )}

          <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div>
                <label htmlFor="name" className="text-gray-300">Name</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  className="appearance-none rounded-lg relative block w-full px-3 py-2 mt-1 border border-gray-700 bg-gray-900/50 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Your name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="collegeName" className="text-gray-300">College Name</label>
                <input
                  id="collegeName"
                  name="collegeName"
                  type="text"
                  required
                  className="appearance-none rounded-lg relative block w-full px-3 py-2 mt-1 border border-gray-700 bg-gray-900/50 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Your college name"
                  value={formData.collegeName}
                  onChange={(e) => setFormData({ ...formData, collegeName: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="email" className="text-gray-300">Email Address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  className="appearance-none rounded-lg relative block w-full px-3 py-2 mt-1 border border-gray-700 bg-gray-900/50 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Your email address"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="password" className="text-gray-300">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  className="appearance-none rounded-lg relative block w-full px-3 py-2 mt-1 border border-gray-700 bg-gray-900/50 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Create a password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
              </div>
              {/* New Phone Number Field */}
              <div>
                <label htmlFor="phone" className="text-gray-300">Phone Number</label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  required
                  className="appearance-none rounded-lg relative block w-full px-3 py-2 mt-1 border border-gray-700 bg-gray-900/50 text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Your phone number"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
            </div>

            <button
              type="submit"
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent rounded-lg text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all duration-300 hover:scale-[1.02]"
            >
              Register
            </button>

            <div className="text-center text-sm text-gray-300">
              Already have an account?{' '}
              <Link href="/login" className="text-indigo-400 hover:text-indigo-300">
                Sign in
              </Link>
            </div>
          </form>
        </div>
      </div>
    </PageTransition>
  );
}