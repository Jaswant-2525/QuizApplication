/**
 * ========================================
 * SCHEDULER MODULE
 * ========================================
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();

/**
 * Scheduled Function: Cleanup old sessions
 */
exports.cleanupOldSessions = functions.pubsub
    .schedule('every 24 hours')
    .onRun(async (context) => {
        try {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            const oldSessions = await db.collection('quizSessions')
                .where('startedAt', '<', admin.firestore.Timestamp.fromDate(thirtyDaysAgo))
                .get();

            const deletePromises = oldSessions.docs.map(doc => doc.ref.delete());
            await Promise.all(deletePromises);

            console.log(`Deleted ${oldSessions.size} old sessions`);
            return null;
        } catch (error) {
            console.error('Error cleaning up old sessions:', error);
            return null;
        }
    });

/**
 * Scheduled Function: Update leaderboards
 */
exports.updateLeaderboards = functions.pubsub
    .schedule('every 6 hours')
    .onRun(async (context) => {
        try {
            // Recalculate student rankings
            const studentsSnapshot = await db.collection('users')
                .where('role', '==', 'student')
                .orderBy('stats.totalPoints', 'desc')
                .get();

            const updatePromises = studentsSnapshot.docs.map((doc, index) => {
                return doc.ref.update({
                    'stats.rank': index + 1
                });
            });

            await Promise.all(updatePromises);

            console.log('Leaderboards updated');
            return null;
        } catch (error) {
            console.error('Error updating leaderboards:', error);
            return null;
        }
    });

module.exports = exports;
