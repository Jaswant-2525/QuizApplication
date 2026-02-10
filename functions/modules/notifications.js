/**
 * ========================================
 * NOTIFICATIONS MODULE - Cloud Functions
 * ========================================
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const nodemailer = require('nodemailer');

const db = admin.firestore();

// Email transporter configuration
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: functions.config().email?.user || 'your-email@gmail.com',
        pass: functions.config().email?.password || 'your-app-password'
    }
});

/**
 * Callable Function: Get User Notifications
 */
exports.getNotifications = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { limit, onlyUnread } = data;
        const maxLimit = Math.min(limit || 50, 100);

        let query = db.collection('notifications')
            .where('recipientId', '==', context.auth.uid)
            .orderBy('createdAt', 'desc')
            .limit(maxLimit);

        if (onlyUnread) {
            query = query.where('read', '==', false);
        }

        const snapshot = await query.get();

        const notifications = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return { success: true, notifications };

    } catch (error) {
        console.error('Error getting notifications:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Mark Notification as Read
 */
exports.markNotificationRead = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { notificationId } = data;

        await db.collection('notifications').doc(notificationId).update({
            read: true,
            readAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return { success: true };

    } catch (error) {
        console.error('Error marking notification as read:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Send Email Notification
 */
exports.sendEmailNotification = functions.https.onCall(async (data, context) => {
    try {
        const { to, subject, html } = data;

        const mailOptions = {
            from: `QuizMaster <${functions.config().email?.user}>`,
            to,
            subject,
            html
        };

        await transporter.sendMail(mailOptions);

        return { success: true, message: 'Email sent' };

    } catch (error) {
        console.error('Error sending email:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Trigger: Send quiz reminder notifications
 */
exports.sendQuizReminders = functions.pubsub
    .schedule('every 1 hours')
    .onRun(async (context) => {
        try {
            const now = admin.firestore.Timestamp.now();
            const reminderTime = new Date(now.toDate().getTime() + 24 * 60 * 60 * 1000);

            // Find quizzes starting in 24 hours
            const upcomingQuizzes = await db.collection('quizzes')
                .where('status', '==', 'published')
                .where('scheduledStartTime', '>', now)
                .where('scheduledStartTime', '<', admin.firestore.Timestamp.fromDate(reminderTime))
                .get();

            for (const quizDoc of upcomingQuizzes.docs) {
                const quizData = quizDoc.data();

                // Send notifications to assigned students
                if (quizData.assignedTo && quizData.assignedTo.length > 0) {
                    const notificationPromises = quizData.assignedTo.map(studentId => {
                        return db.collection('notifications').add({
                            recipientId: studentId,
                            type: 'quiz_reminder',
                            title: 'Quiz Reminder',
                            message: `Reminder: "${quizData.title}" starts in 24 hours`,
                            data: { quizId: quizDoc.id },
                            read: false,
                            createdAt: admin.firestore.FieldValue.serverTimestamp()
                        });
                    });

                    await Promise.all(notificationPromises);
                }
            }

            return null;
        } catch (error) {
            console.error('Error sending quiz reminders:', error);
            return null;
        }
    });

module.exports = exports;
