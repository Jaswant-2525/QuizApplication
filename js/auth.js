/**
 * ========================================
 * AUTHENTICATION MODULE - auth.js
 * ========================================
 * 
 * Handles all authentication logic for QuizVerse:
 * - User Sign Up (with role selection: Student/Faculty)
 * - User Login (with role-based redirect)
 * - User Logout
 * - Auth State Protection (checkAuth function)
 * 
 * Firebase v9+ Modular SDK
 */

import { 
    auth, 
    db, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged,
    googleProvider,
    signInWithPopup,
    doc, 
    setDoc, 
    getDoc,
    Timestamp
} from './firebase-config.js';

// ============================================
// 📝 SIGN UP FUNCTION
// ============================================

/**
 * Register a new user with email, password, and role
 * Creates an auth user and a corresponding Firestore document
 * 
 * @param {string} email - User's email address
 * @param {string} password - User's password (min 8 chars)
 * @param {string} name - User's full name
 * @param {string} role - User's role ('student' or 'faculty')
 * @returns {Promise<Object>} Created user object
 */
export const signUpUser = async (email, password, name, role) => {
    try {
        // Validate inputs
        if (!email || !password || !name || !role) {
            throw new Error("All fields are required");
        }
        
        if (password.length < 8) {
            throw new Error("Password must be at least 8 characters");
        }
        
        if (!['student', 'faculty'].includes(role.toLowerCase())) {
            throw new Error("Role must be 'student' or 'faculty'");
        }

        // Create authentication user
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // Create user profile document in Firestore
        const userDocRef = doc(db, "users", user.uid);
        const userData = {
            uid: user.uid,
            email: email,
            name: name,
            role: role.toLowerCase(),
            stats: {
                quizzesTaken: 0,
                avgScore: 0,
                points: 0
            },
            createdAt: Timestamp.now()
        };

        await setDoc(userDocRef, userData);

        console.log("✅ User registered successfully:", user.uid);
        
        // Redirect based on role
        redirectByRole(role.toLowerCase());

        return { user, userData };

    } catch (error) {
        console.error("❌ Sign up error:", error.message);
        throw error;
    }
};

// ============================================
// 🔐 LOGIN FUNCTION
// ============================================

/**
 * Login user with email and password
 * Fetches user profile and redirects based on role
 * 
 * @param {string} email - User's email address
 * @param {string} password - User's password
 * @returns {Promise<Object>} Logged in user object with profile
 */
export const loginUser = async (email, password) => {
    try {
        // Validate inputs
        if (!email || !password) {
            throw new Error("Email and password are required");
        }

        // Sign in with Firebase Auth
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // Fetch user profile from Firestore
        const userDocRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userDocRef);

        if (!userSnap.exists()) {
            // User exists in Auth but not in Firestore (edge case)
            throw new Error("User profile not found. Please contact support.");
        }

        const userData = userSnap.data();
        console.log("✅ User logged in successfully:", user.uid, "Role:", userData.role);

        // Redirect based on role
        redirectByRole(userData.role);

        return { user, userData };

    } catch (error) {
        console.error("❌ Login error:", error.message);
        throw error;
    }
};

// ============================================
// 🌐 GOOGLE SIGN IN
// ============================================

/**
 * Sign in with Google (creates user profile if first time)
 * @param {string} defaultRole - Default role for new users ('student' or 'faculty')
 * @returns {Promise<Object>} User object with profile
 */
export const signInWithGoogle = async (defaultRole = 'student') => {
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;

        // Check if user profile exists
        const userDocRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userDocRef);

        let userData;

        if (!userSnap.exists()) {
            // First time Google sign-in - create profile
            userData = {
                uid: user.uid,
                email: user.email,
                name: user.displayName || 'Google User',
                role: defaultRole.toLowerCase(),
                stats: {
                    quizzesTaken: 0,
                    avgScore: 0,
                    points: 0
                },
                createdAt: Timestamp.now()
            };
            await setDoc(userDocRef, userData);
            console.log("✅ New Google user profile created");
        } else {
            userData = userSnap.data();
        }

        console.log("✅ Google sign-in successful:", user.uid);
        redirectByRole(userData.role);

        return { user, userData };

    } catch (error) {
        console.error("❌ Google sign-in error:", error.message);
        throw error;
    }
};

// ============================================
// 🚪 LOGOUT FUNCTION
// ============================================

/**
 * Log out the current user and redirect to login page
 * @returns {Promise<void>}
 */
export const logoutUser = async () => {
    try {
        await signOut(auth);
        console.log("✅ User logged out successfully");
        window.location.href = 'login.html';
    } catch (error) {
        console.error("❌ Logout error:", error.message);
        throw error;
    }
};

// ============================================
// 🛡️ AUTH PROTECTION (checkAuth)
// ============================================

/**
 * Check if user is authenticated and has the required role
 * Redirects to login if not authenticated or wrong role
 * 
 * @param {string|null} requiredRole - Required role ('student', 'faculty', or null for any)
 * @returns {Promise<Object>} User profile data if authorized
 */
export const checkAuth = (requiredRole = null) => {
    return new Promise((resolve, reject) => {
        onAuthStateChanged(auth, async (user) => {
            // Check if user is logged in
            if (!user) {
                console.warn("⚠️ No authenticated user. Redirecting to login...");
                window.location.href = 'login.html';
                reject(new Error("Not authenticated"));
                return;
            }

            try {
                // Fetch user profile
                const userDocRef = doc(db, "users", user.uid);
                const userSnap = await getDoc(userDocRef);

                if (!userSnap.exists()) {
                    console.error("❌ User profile not found");
                    await logoutUser();
                    reject(new Error("User profile not found"));
                    return;
                }

                const userData = { uid: user.uid, ...userSnap.data() };

                // Check role if required
                if (requiredRole && userData.role !== requiredRole.toLowerCase()) {
                    console.warn(`⚠️ Access denied. Required role: ${requiredRole}, User role: ${userData.role}`);
                    
                    // Redirect to appropriate dashboard
                    redirectByRole(userData.role);
                    reject(new Error("Unauthorized role"));
                    return;
                }

                console.log("✅ Auth check passed. User:", userData.name, "Role:", userData.role);
                resolve(userData);

            } catch (error) {
                console.error("❌ Auth check error:", error);
                reject(error);
            }
        });
    });
};

// ============================================
// 🔀 REDIRECT HELPER
// ============================================

/**
 * Redirect user to appropriate dashboard based on role
 * @param {string} role - User's role ('student' or 'faculty')
 */
const redirectByRole = (role) => {
    const currentPage = window.location.pathname.split('/').pop();
    
    if (role === 'faculty') {
        // Faculty users go to faculty dashboard
        if (currentPage !== 'faculty_dashbaord.html' && currentPage !== 'create_quiz.html') {
            window.location.href = 'faculty_dashbaord.html';
        }
    } else {
        // Student users go to student dashboard
        if (currentPage !== 'dashboard.html' && currentPage !== 'quizes.html' && currentPage !== 'leadersboard.html') {
            window.location.href = 'dashboard.html';
        }
    }
};

// ============================================
// 📊 AUTH STATE LISTENER (Optional usage)
// ============================================

/**
 * Set up a global auth state listener
 * @param {Function} callback - Function to call when auth state changes
 */
export const onAuthChange = (callback) => {
    return onAuthStateChanged(auth, callback);
};

// ============================================
// 🎯 DOM INITIALIZATION FOR AUTH PAGES
// ============================================

/**
 * Initialize login page functionality
 * Call this function at the end of login.html
 */
export const initLoginPage = () => {
    const form = document.querySelector('form');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const googleBtn = document.querySelector('.social-btn'); // First social button is Google

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const submitBtn = form.querySelector('.submit-btn');
            const originalText = submitBtn.innerHTML;
            
            try {
                submitBtn.innerHTML = 'Logging in...';
                submitBtn.disabled = true;
                
                await loginUser(emailInput.value, passwordInput.value);
                
            } catch (error) {
                alert(getErrorMessage(error.code || error.message));
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            }
        });
    }

    // Google Sign In
    if (googleBtn) {
        googleBtn.addEventListener('click', async () => {
            try {
                await signInWithGoogle('student');
            } catch (error) {
                alert(getErrorMessage(error.code || error.message));
            }
        });
    }
};

/**
 * Initialize signup page functionality
 * Call this function at the end of signup.html
 */
export const initSignupPage = () => {
    const form = document.querySelector('form');
    const nameInput = document.getElementById('fullname');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const confirmPasswordInput = document.getElementById('confirm_password');
    
    // Check for role selector - if not present, we'll add one dynamically
    let roleSelector = document.getElementById('role');
    
    if (!roleSelector) {
        // Create role selector dynamically if not in HTML
        const roleGroup = document.createElement('div');
        roleGroup.className = 'input-group';
        roleGroup.style.marginBottom = '1rem';
        roleGroup.innerHTML = `
            <select id="role" required class="glass-input" style="padding: 14px; cursor: pointer;">
                <option value="">Select Role</option>
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
            </select>
            <label for="role" class="floating-label" style="top: -10px; font-size: 0.8rem; opacity: 1;">Account Type</label>
        `;
        
        // Insert after confirm password field
        if (confirmPasswordInput && confirmPasswordInput.parentNode) {
            confirmPasswordInput.parentNode.after(roleGroup);
        }
        
        roleSelector = document.getElementById('role');
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const submitBtn = form.querySelector('.submit-btn');
            const originalText = submitBtn.innerHTML;
            
            try {
                // Validate passwords match
                if (passwordInput.value !== confirmPasswordInput.value) {
                    throw new Error("Passwords do not match");
                }
                
                // Validate role is selected
                const role = roleSelector.value;
                if (!role) {
                    throw new Error("Please select a role");
                }
                
                submitBtn.innerHTML = 'Creating Account...';
                submitBtn.disabled = true;
                
                await signUpUser(
                    emailInput.value, 
                    passwordInput.value, 
                    nameInput.value, 
                    role
                );
                
            } catch (error) {
                alert(getErrorMessage(error.code || error.message));
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            }
        });
    }
};

// ============================================
// 🔧 ERROR MESSAGE HELPER
// ============================================

/**
 * Convert Firebase error codes to user-friendly messages
 * @param {string} errorCode - Firebase error code
 * @returns {string} User-friendly error message
 */
const getErrorMessage = (errorCode) => {
    const errorMessages = {
        'auth/email-already-in-use': 'This email is already registered. Try logging in instead.',
        'auth/invalid-email': 'Please enter a valid email address.',
        'auth/operation-not-allowed': 'Email/password sign-in is not enabled. Contact support.',
        'auth/weak-password': 'Password is too weak. Use at least 8 characters.',
        'auth/user-disabled': 'This account has been disabled. Contact support.',
        'auth/user-not-found': 'No account found with this email.',
        'auth/wrong-password': 'Incorrect password. Please try again.',
        'auth/invalid-credential': 'Invalid credentials. Please check your email and password.',
        'auth/too-many-requests': 'Too many failed attempts. Please try again later.',
        'auth/popup-closed-by-user': 'Sign-in popup was closed. Please try again.',
        'auth/network-request-failed': 'Network error. Please check your connection.',
    };

    return errorMessages[errorCode] || errorCode;
};

console.log("🔐 Auth module loaded successfully!");
