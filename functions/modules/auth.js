/**
 * ========================================
 * AUTHENTICATION MODULE - Cloud Functions
 * ========================================
 * 
 * Handles user authentication, registration, and role-based access control
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { validateEmail, validatePassword, validateRole } = require('../utils/validators');
const { sendWelcomeEmail, sendVerificationEmail } = require('../utils/emailService');

const db = admin.firestore();

/**
 * Trigger: On user creation
 * Creates user profile document in Firestore with role-based setup
 */
exports.onUserCreate = functions.auth.user().onCreate(async (user) => {
    try {
        const { uid, email, displayName, photoURL } = user;

        // Default profile (will be updated by client)
        const userProfile = {
            uid,
            email,
            displayName: displayName || email.split('@')[0],
            photoURL: photoURL || null,
            role: 'student', // Default role
            status: 'pending', // pending, active, suspended
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            lastLogin: admin.firestore.FieldValue.serverTimestamp(),
            emailVerified: false,
            profile: {
                bio: '',
                phone: '',
                institution: '',
                department: '',
                batch: '',
                rollNumber: ''
            },
            preferences: {
                theme: 'light',
                language: 'en',
                emailNotifications: true,
                pushNotifications: true
            },
            stats: {
                totalQuizzes: 0,
                completedQuizzes: 0,
                averageScore: 0,
                totalPoints: 0,
                rank: 0,
                badges: []
            }
        };

        await db.collection('users').doc(uid).set(userProfile);
        
        console.log(`User profile created for ${email}`);
        
        // Send welcome email
        await sendWelcomeEmail(email, displayName || 'User');
        
        return true;
    } catch (error) {
        console.error('Error in onUserCreate:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Register Faculty
 * Requires admin approval before activation
 */
exports.registerFaculty = functions.https.onCall(async (data, context) => {
    try {
        const { email, password, name, institution, department } = data;

        // Validate inputs
        if (!validateEmail(email)) {
            throw new functions.https.HttpsError('invalid-argument', 'Invalid email format');
        }

        if (!validatePassword(password)) {
            throw new functions.https.HttpsError(
                'invalid-argument', 
                'Password must be at least 8 characters with uppercase, lowercase, and number'
            );
        }

        // Create auth user
        const userRecord = await admin.auth().createUser({
            email,
            password,
            displayName: name,
            emailVerified: false
        });

        // Create faculty profile with pending status
        await db.collection('users').doc(userRecord.uid).set({
            uid: userRecord.uid,
            email,
            displayName: name,
            role: 'faculty',
            status: 'pending', // Requires admin approval
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            profile: {
                institution,
                department,
                bio: '',
                qualifications: []
            },
            stats: {
                quizzesCreated: 0,
                totalStudents: 0,
                totalQuestions: 0
            },
            approvalRequest: {
                requestedAt: admin.firestore.FieldValue.serverTimestamp(),
                status: 'pending',
                reviewedBy: null,
                reviewedAt: null
            }
        });

        // Set custom claims (pending)
        await admin.auth().setCustomUserClaims(userRecord.uid, {
            role: 'faculty',
            status: 'pending'
        });

        // Notify admins about new faculty registration
        await notifyAdminsNewFacultyRequest(userRecord.uid, name, email, institution);

        return {
            success: true,
            message: 'Faculty registration submitted. Awaiting admin approval.',
            uid: userRecord.uid
        };
    } catch (error) {
        console.error('Error in registerFaculty:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Update User Role
 * Admin only - Updates user role and custom claims
 */
exports.updateUserRole = functions.https.onCall(async (data, context) => {
    try {
        // Check if caller is admin
        if (!context.auth || context.auth.token.role !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Only admins can update roles');
        }

        const { uid, role, status } = data;

        if (!validateRole(role)) {
            throw new functions.https.HttpsError('invalid-argument', 'Invalid role');
        }

        // Update custom claims
        await admin.auth().setCustomUserClaims(uid, { role, status });

        // Update Firestore document
        await db.collection('users').doc(uid).update({
            role,
            status,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            'approvalRequest.status': status === 'active' ? 'approved' : 'rejected',
            'approvalRequest.reviewedBy': context.auth.uid,
            'approvalRequest.reviewedAt': admin.firestore.FieldValue.serverTimestamp()
        });

        // Send notification to user
        const userDoc = await db.collection('users').doc(uid).get();
        const userData = userDoc.data();
        
        if (status === 'active') {
            await sendWelcomeEmail(userData.email, userData.displayName);
        }

        return { success: true, message: 'User role updated successfully' };
    } catch (error) {
        console.error('Error in updateUserRole:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Generate Custom Token
 * For secure authentication in PWA/mobile apps
 */
exports.generateCustomToken = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const uid = context.auth.uid;
        const customToken = await admin.auth().createCustomToken(uid);

        return { token: customToken };
    } catch (error) {
        console.error('Error generating custom token:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Trigger: On user deletion
 * Cleanup user data from Firestore
 */
exports.onUserDelete = functions.auth.user().onDelete(async (user) => {
    try {
        const uid = user.uid;

        // Delete user document
        await db.collection('users').doc(uid).delete();

        // Delete user's quiz submissions
        const submissionsSnapshot = await db.collection('submissions')
            .where('studentId', '==', uid)
            .get();
        
        const deletePromises = submissionsSnapshot.docs.map(doc => doc.ref.delete());
        await Promise.all(deletePromises);

        // If faculty, transfer or delete their quizzes
        const quizzesSnapshot = await db.collection('quizzes')
            .where('createdBy', '==', uid)
            .get();
        
        for (const doc of quizzesSnapshot.docs) {
            await doc.ref.update({
                createdBy: 'deleted_user',
                status: 'archived'
            });
        }

        console.log(`Cleaned up data for deleted user: ${uid}`);
        return true;
    } catch (error) {
        console.error('Error in onUserDelete:', error);
        return false;
    }
});

/**
 * Helper: Notify admins about new faculty registration
 */
async function notifyAdminsNewFacultyRequest(uid, name, email, institution) {
    try {
        const adminsSnapshot = await db.collection('users')
            .where('role', '==', 'admin')
            .where('status', '==', 'active')
            .get();

        const notificationPromises = adminsSnapshot.docs.map(adminDoc => {
            return db.collection('notifications').add({
                recipientId: adminDoc.id,
                type: 'faculty_registration',
                title: 'New Faculty Registration Request',
                message: `${name} (${email}) from ${institution} has requested faculty access.`,
                data: {
                    facultyId: uid,
                    name,
                    email,
                    institution
                },
                read: false,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        });

        await Promise.all(notificationPromises);
    } catch (error) {
        console.error('Error notifying admins:', error);
    }
}

/**
 * HTTP Function: Verify email token
 */
exports.verifyEmail = functions.https.onRequest(async (req, res) => {
    try {
        const { token } = req.query;

        if (!token) {
            return res.status(400).json({ error: 'Token is required' });
        }

        // Verify JWT token
        const decoded = jwt.verify(token, functions.config().jwt.secret);
        const { uid } = decoded;

        // Update user email verification status
        await admin.auth().updateUser(uid, {
            emailVerified: true
        });

        await db.collection('users').doc(uid).update({
            emailVerified: true,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        res.redirect('/login.html?verified=true');
    } catch (error) {
        console.error('Error verifying email:', error);
        res.status(400).json({ error: 'Invalid or expired token' });
    }
});
