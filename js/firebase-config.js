/**
 * ========================================
 * FIREBASE CONFIGURATION & INITIALIZATION
 * ========================================
 * 
 * Firebase v9+ Modular SDK Configuration
 * This file initializes Firebase services used throughout the QuizVerse application.
 * 
 * IMPORTANT: Replace the firebaseConfig object with your own Firebase project credentials
 * from Firebase Console > Project Settings > Your Apps > Web App
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
    getFirestore, 
    doc, 
    setDoc, 
    getDoc, 
    getDocs, 
    addDoc, 
    updateDoc, 
    deleteDoc,
    collection, 
    query, 
    where, 
    orderBy, 
    limit,
    Timestamp,
    increment,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// ============================================
// 🔧 FIREBASE PROJECT CONFIGURATION
// ============================================
// Replace with your Firebase project credentials from Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyADpO2T9Hd8Sbhu0brfq8qHFDY_T-U4-7s",
  authDomain: "quizwebapplication-3ce43.firebaseapp.com",
  projectId: "quizwebapplication-3ce43",
  storageBucket: "quizwebapplication-3ce43.firebasestorage.app",
  messagingSenderId: "1014629189194",
  appId: "1:1014629189194:web:e51f2eeb2b308ba19e88b3",
  measurementId: "G-7C11WB8BBD"
};

// ============================================
// 🚀 INITIALIZE FIREBASE SERVICES
// ============================================

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication
const auth = getAuth(app);

// Initialize Cloud Firestore
const db = getFirestore(app);

// Initialize Google Auth Provider
const googleProvider = new GoogleAuthProvider();

// ============================================
// 📤 EXPORT SERVICES & METHODS
// ============================================

// Export Firebase App instance
export { app };

// Export Auth instance and methods
export { 
    auth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged,
    googleProvider,
    signInWithPopup
};

// Export Firestore instance and methods
export { 
    db, 
    doc, 
    setDoc, 
    getDoc, 
    getDocs, 
    addDoc, 
    updateDoc, 
    deleteDoc,
    collection, 
    query, 
    where, 
    orderBy, 
    limit,
    Timestamp,
    increment,
    serverTimestamp
};

// ============================================
// 🛠️ UTILITY FUNCTIONS
// ============================================

/**
 * Get the current authenticated user
 * @returns {Promise<Object|null>} Current user object or null
 */
export const getCurrentUser = () => {
    return new Promise((resolve, reject) => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            unsubscribe();
            resolve(user);
        }, reject);
    });
};

/**
 * Get user profile data from Firestore
 * @param {string} uid - User ID
 * @returns {Promise<Object|null>} User profile data or null
 */
export const getUserProfile = async (uid) => {
    try {
        const userDocRef = doc(db, "users", uid);
        const userSnap = await getDoc(userDocRef);
        
        if (userSnap.exists()) {
            return { uid: userSnap.id, ...userSnap.data() };
        }
        return null;
    } catch (error) {
        console.error("Error fetching user profile:", error);
        throw error;
    }
};

/**
 * Convert Firestore Timestamp to readable date string
 * @param {Timestamp} timestamp - Firestore timestamp
 * @returns {string} Formatted date string
 */
export const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

/**
 * Convert datetime-local input value to Firestore Timestamp
 * @param {string} dateTimeStr - datetime-local input value
 * @returns {Timestamp} Firestore Timestamp
 */
export const toFirestoreTimestamp = (dateTimeStr) => {
    if (!dateTimeStr) return null;
    return Timestamp.fromDate(new Date(dateTimeStr));
};

console.log("🔥 Firebase initialized successfully!");
