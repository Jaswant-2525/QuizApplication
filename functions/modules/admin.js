/**
 * ========================================
 * ADMIN MODULE - Cloud Functions
 * ========================================
 * 
 * Administrative functions for user management, system monitoring
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();

/**
 * Callable Function: Get All Users
 * Admin only - List all users with filtering
 */
exports.getAllUsers = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Admin access required');
        }

        const { role, status, limit, startAfter } = data;
        const maxLimit = Math.min(limit || 50, 100);

        let query = db.collection('users');

        if (role) query = query.where('role', '==', role);
        if (status) query = query.where('status', '==', status);

        if (startAfter) {
            const lastDoc = await db.collection('users').doc(startAfter).get();
            query = query.startAfter(lastDoc);
        }

        const snapshot = await query.limit(maxLimit).get();

        const users = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return {
            success: true,
            users,
            hasMore: snapshot.size === maxLimit
        };

    } catch (error) {
        console.error('Error getting users:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Approve Faculty Request
 */
exports.approveFaculty = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Admin access required');
        }

        const { facultyId, approved } = data;

        const newStatus = approved ? 'active' : 'rejected';

        // Update custom claims
        await admin.auth().setCustomUserClaims(facultyId, {
            role: 'faculty',
            status: newStatus
        });

        // Update Firestore
        await db.collection('users').doc(facultyId).update({
            status: newStatus,
            'approvalRequest.status': approved ? 'approved' : 'rejected',
            'approvalRequest.reviewedBy': context.auth.uid,
            'approvalRequest.reviewedAt': admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Notify faculty
        const facultyDoc = await db.collection('users').doc(facultyId).get();
        const facultyData = facultyDoc.data();

        await db.collection('notifications').add({
            recipientId: facultyId,
            type: 'account_status',
            title: approved ? 'Account Approved' : 'Account Rejected',
            message: approved ? 
                'Your faculty account has been approved. You can now create quizzes.' :
                'Your faculty account request has been rejected. Please contact support.',
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return {
            success: true,
            message: approved ? 'Faculty approved' : 'Faculty rejected'
        };

    } catch (error) {
        console.error('Error approving faculty:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Suspend User
 */
exports.suspendUser = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Admin access required');
        }

        const { userId, reason, duration } = data; // duration in days

        // Disable auth account
        await admin.auth().updateUser(userId, {
            disabled: true
        });

        // Update Firestore
        const suspensionEnd = duration ? 
            new Date(Date.now() + duration * 24 * 60 * 60 * 1000) : null;

        await db.collection('users').doc(userId).update({
            status: 'suspended',
            suspension: {
                reason,
                suspendedBy: context.auth.uid,
                suspendedAt: admin.firestore.FieldValue.serverTimestamp(),
                endsAt: suspensionEnd,
                duration
            },
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Log action
        await db.collection('adminLogs').add({
            action: 'suspend_user',
            performedBy: context.auth.uid,
            targetUser: userId,
            reason,
            timestamp: admin.firestore.FieldValue.serverTimestamp()
        });

        return { success: true, message: 'User suspended' };

    } catch (error) {
        console.error('Error suspending user:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Create Institution
 */
exports.createInstitution = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Admin access required');
        }

        const { name, code, address, departments } = data;

        const institution = {
            name,
            code,
            address,
            departments: departments || [],
            status: 'active',
            createdBy: context.auth.uid,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            stats: {
                totalFaculty: 0,
                totalStudents: 0,
                totalQuizzes: 0
            }
        };

        const instRef = await db.collection('institutions').add(institution);

        return {
            success: true,
            institutionId: instRef.id,
            message: 'Institution created successfully'
        };

    } catch (error) {
        console.error('Error creating institution:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Get System Statistics
 */
exports.getSystemStats = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Admin access required');
        }

        // Get counts
        const [usersSnap, quizzesSnap, submissionsSnap, institutionsSnap] = await Promise.all([
            db.collection('users').get(),
            db.collection('quizzes').get(),
            db.collection('submissions').get(),
            db.collection('institutions').get()
        ]);

        const users = usersSnap.docs.map(d => d.data());
        const quizzes = quizzesSnap.docs.map(d => d.data());
        const submissions = submissionsSnap.docs.map(d => d.data());

        const stats = {
            users: {
                total: users.length,
                students: users.filter(u => u.role === 'student').length,
                faculty: users.filter(u => u.role === 'faculty').length,
                admins: users.filter(u => u.role === 'admin').length,
                pending: users.filter(u => u.status === 'pending').length,
                active: users.filter(u => u.status === 'active').length,
                suspended: users.filter(u => u.status === 'suspended').length
            },
            quizzes: {
                total: quizzes.length,
                published: quizzes.filter(q => q.isPublished).length,
                draft: quizzes.filter(q => q.status === 'draft').length,
                active: quizzes.filter(q => q.status === 'active').length,
                completed: quizzes.filter(q => q.status === 'completed').length
            },
            submissions: {
                total: submissions.length,
                flagged: submissions.filter(s => s.flaggedForReview).length,
                averageScore: submissions.reduce((sum, s) => sum + s.percentage, 0) / submissions.length || 0
            },
            institutions: {
                total: institutionsSnap.size
            },
            recentActivity: await getRecentActivity()
        };

        return { success: true, stats };

    } catch (error) {
        console.error('Error getting system stats:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Get Activity Logs
 */
exports.getActivityLogs = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Admin access required');
        }

        const { limit, action, startDate, endDate } = data;
        const maxLimit = Math.min(limit || 50, 100);

        let query = db.collection('adminLogs')
            .orderBy('timestamp', 'desc');

        if (action) {
            query = query.where('action', '==', action);
        }

        if (startDate) {
            query = query.where('timestamp', '>=', admin.firestore.Timestamp.fromDate(new Date(startDate)));
        }

        if (endDate) {
            query = query.where('timestamp', '<=', admin.firestore.Timestamp.fromDate(new Date(endDate)));
        }

        const snapshot = await query.limit(maxLimit).get();

        const logs = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return { success: true, logs };

    } catch (error) {
        console.error('Error getting activity logs:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Broadcast Announcement
 */
exports.broadcastAnnouncement = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'admin') {
            throw new functions.https.HttpsError('permission-denied', 'Admin access required');
        }

        const { title, message, targetRole, targetInstitution } = data;

        // Create announcement document
        const announcement = {
            title,
            message,
            createdBy: context.auth.uid,
            targetRole: targetRole || 'all', // 'all', 'student', 'faculty'
            targetInstitution: targetInstitution || 'all',
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'active'
        };

        const announcementRef = await db.collection('announcements').add(announcement);

        // Get target users
        let query = db.collection('users');
        
        if (targetRole && targetRole !== 'all') {
            query = query.where('role', '==', targetRole);
        }

        if (targetInstitution && targetInstitution !== 'all') {
            query = query.where('profile.institution', '==', targetInstitution);
        }

        const usersSnapshot = await query.get();

        // Send notification to all target users
        const notificationPromises = usersSnapshot.docs.map(userDoc => {
            return db.collection('notifications').add({
                recipientId: userDoc.id,
                type: 'announcement',
                title,
                message,
                data: {
                    announcementId: announcementRef.id
                },
                read: false,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        });

        await Promise.all(notificationPromises);

        return {
            success: true,
            message: `Announcement sent to ${usersSnapshot.size} users`
        };

    } catch (error) {
        console.error('Error broadcasting announcement:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Helper: Get recent activity
 */
async function getRecentActivity() {
    const logs = await db.collection('adminLogs')
        .orderBy('timestamp', 'desc')
        .limit(10)
        .get();

    return logs.docs.map(doc => doc.data());
}

/**
 * Scheduled Function: Auto-unsuspend users
 */
exports.autoUnsuspendUsers = functions.pubsub
    .schedule('every 24 hours')
    .onRun(async (context) => {
        try {
            const now = new Date();

            const suspendedUsers = await db.collection('users')
                .where('status', '==', 'suspended')
                .get();

            for (const userDoc of suspendedUsers.docs) {
                const userData = userDoc.data();
                
                if (userData.suspension && userData.suspension.endsAt) {
                    const endsAt = userData.suspension.endsAt.toDate();
                    
                    if (now >= endsAt) {
                        // Unsuspend user
                        await admin.auth().updateUser(userDoc.id, {
                            disabled: false
                        });

                        await userDoc.ref.update({
                            status: 'active',
                            suspension: null,
                            updatedAt: admin.firestore.FieldValue.serverTimestamp()
                        });

                        // Notify user
                        await db.collection('notifications').add({
                            recipientId: userDoc.id,
                            type: 'account_status',
                            title: 'Account Reactivated',
                            message: 'Your account suspension has ended. Welcome back!',
                            read: false,
                            createdAt: admin.firestore.FieldValue.serverTimestamp()
                        });

                        console.log(`Unsuspended user: ${userDoc.id}`);
                    }
                }
            }

            return null;
        } catch (error) {
            console.error('Error in autoUnsuspendUsers:', error);
            return null;
        }
    });
