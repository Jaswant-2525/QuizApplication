/**
 * ========================================
 * SECURITY & ANTI-CHEATING MODULE
 * ========================================
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();

/**
 * Callable Function: Report Tab Switch
 */
exports.reportTabSwitch = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { sessionId, timestamp } = data;

        await db.collection('quizSessions').doc(sessionId).update({
            tabSwitches: admin.firestore.FieldValue.increment(1),
            suspiciousActivity: admin.firestore.FieldValue.arrayUnion({
                type: 'tab_switch',
                timestamp,
                detectedAt: admin.firestore.FieldValue.serverTimestamp()
            })
        });

        return { success: true };

    } catch (error) {
        console.error('Error reporting tab switch:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Report Copy/Paste Attempt
 */
exports.reportCopyPaste = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { sessionId, action } = data; // 'copy' or 'paste'

        await db.collection('quizSessions').doc(sessionId).update({
            suspiciousActivity: admin.firestore.FieldValue.arrayUnion({
                type: action === 'copy' ? 'copy_attempt' : 'paste_attempt',
                detectedAt: admin.firestore.FieldValue.serverTimestamp()
            })
        });

        return { success: true };

    } catch (error) {
        console.error('Error reporting copy/paste:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Verify Full Screen Mode
 */
exports.verifyFullScreen = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { sessionId, inFullScreen } = data;

        if (!inFullScreen) {
            await db.collection('quizSessions').doc(sessionId).update({
                suspiciousActivity: admin.firestore.FieldValue.arrayUnion({
                    type: 'fullscreen_exit',
                    detectedAt: admin.firestore.FieldValue.serverTimestamp()
                })
            });
        }

        return { success: true };

    } catch (error) {
        console.error('Error verifying fullscreen:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Rate Limiter Middleware
 */
exports.rateLimiter = functions.https.onRequest(async (req, res) => {
    // Implement rate limiting logic
    const clientIP = req.ip;
    const endpoint = req.path;

    // Check request count from this IP
    const rateLimitDoc = await db.collection('rateLimits')
        .doc(`${clientIP}_${endpoint}`)
        .get();

    if (rateLimitDoc.exists) {
        const data = rateLimitDoc.data();
        const now = Date.now();
        const windowStart = data.windowStart.toMillis();

        if (now - windowStart < 60000) { // 1 minute window
            if (data.requestCount >= 100) { // 100 requests per minute
                return res.status(429).json({ error: 'Too many requests' });
            }

            await rateLimitDoc.ref.update({
                requestCount: admin.firestore.FieldValue.increment(1)
            });
        } else {
            await rateLimitDoc.ref.set({
                requestCount: 1,
                windowStart: admin.firestore.FieldValue.serverTimestamp()
            });
        }
    } else {
        await db.collection('rateLimits').doc(`${clientIP}_${endpoint}`).set({
            requestCount: 1,
            windowStart: admin.firestore.FieldValue.serverTimestamp()
        });
    }

    res.status(200).json({ success: true });
});

module.exports = exports;
