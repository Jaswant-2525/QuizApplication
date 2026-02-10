/**
 * ========================================
 * PROCTORING MODULE
 * ========================================
 * For advanced face detection and monitoring
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();

/**
 * Callable Function: Upload Proctoring Snapshot
 * Store periodic snapshots during quiz
 */
exports.uploadProctoringSnapshot = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { sessionId, imageData, timestamp, faceDetected } = data;

        // Store snapshot metadata
        await db.collection('proctoringSnapshots').add({
            sessionId,
            studentId: context.auth.uid,
            timestamp,
            faceDetected,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // If no face detected, flag session
        if (!faceDetected) {
            await db.collection('quizSessions').doc(sessionId).update({
                suspiciousActivity: admin.firestore.FieldValue.arrayUnion({
                    type: 'no_face_detected',
                    timestamp,
                    detectedAt: admin.firestore.FieldValue.serverTimestamp()
                })
            });
        }

        return { success: true };

    } catch (error) {
        console.error('Error uploading proctoring snapshot:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Report Multiple Faces Detected
 */
exports.reportMultipleFaces = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { sessionId, faceCount } = data;

        await db.collection('quizSessions').doc(sessionId).update({
            suspiciousActivity: admin.firestore.FieldValue.arrayUnion({
                type: 'multiple_faces',
                faceCount,
                detectedAt: admin.firestore.FieldValue.serverTimestamp()
            })
        });

        return { success: true, warning: 'Multiple faces detected' };

    } catch (error) {
        console.error('Error reporting multiple faces:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

module.exports = exports;
