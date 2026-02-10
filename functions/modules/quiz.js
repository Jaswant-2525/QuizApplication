/**
 * ========================================
 * QUIZ MODULE - Cloud Functions
 * ========================================
 * 
 * Handles all quiz operations: create, update, delete, scheduling, and access control
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const { validateQuizData, validateQuestionType } = require('../utils/validators');
const { generateQuizCode, shuffleArray } = require('../utils/helpers');

const db = admin.firestore();

/**
 * Callable Function: Create Quiz
 * Faculty only - Creates a new quiz with questions
 */
exports.createQuiz = functions.https.onCall(async (data, context) => {
    try {
        // Authentication check
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        // Authorization check (Faculty only)
        if (context.auth.token.role !== 'faculty') {
            throw new functions.https.HttpsError('permission-denied', 'Only faculty can create quizzes');
        }

        const facultyId = context.auth.uid;
        const quizData = data;

        // Validate quiz data
        const validation = validateQuizData(quizData);
        if (!validation.valid) {
            throw new functions.https.HttpsError('invalid-argument', validation.error);
        }

        // Generate unique quiz code
        const quizCode = generateQuizCode();

        // Prepare quiz document
        const quiz = {
            title: quizData.title,
            description: quizData.description || '',
            subject: quizData.subject || '',
            category: quizData.category || 'general',
            
            // Creator info
            createdBy: facultyId,
            createdByName: context.auth.token.name || context.auth.token.email,
            institution: quizData.institution || '',
            department: quizData.department || '',
            
            // Quiz settings
            quizCode,
            duration: quizData.duration || 30, // minutes
            totalMarks: quizData.totalMarks || 100,
            passingMarks: quizData.passingMarks || 40,
            negativeMarking: quizData.negativeMarking || false,
            negativeMarks: quizData.negativeMarks || 0,
            
            // Question settings
            totalQuestions: quizData.questions.length,
            shuffleQuestions: quizData.shuffleQuestions || false,
            shuffleOptions: quizData.shuffleOptions || false,
            showCorrectAnswers: quizData.showCorrectAnswers !== false,
            showResultsImmediately: quizData.showResultsImmediately !== false,
            
            // Scheduling
            scheduledStartTime: quizData.scheduledStartTime ? 
                admin.firestore.Timestamp.fromDate(new Date(quizData.scheduledStartTime)) : null,
            scheduledEndTime: quizData.scheduledEndTime ? 
                admin.firestore.Timestamp.fromDate(new Date(quizData.scheduledEndTime)) : null,
            
            // Access control
            assignedTo: quizData.assignedTo || [], // Array of student IDs or group IDs
            assignmentType: quizData.assignmentType || 'open', // open, specific, group, class
            maxAttempts: quizData.maxAttempts || 1,
            
            // Anti-cheating settings
            antiCheat: {
                fullScreenRequired: quizData.fullScreenRequired || false,
                tabSwitchDetection: quizData.tabSwitchDetection || false,
                copyPasteDisabled: quizData.copyPasteDisabled || true,
                randomizeQuestions: quizData.randomizeQuestions || false,
                proctoring: quizData.proctoring || false,
                faceDetection: quizData.faceDetection || false
            },
            
            // Status and metadata
            status: 'draft', // draft, published, active, completed, archived
            isPublished: false,
            
            // Stats
            stats: {
                totalAttempts: 0,
                averageScore: 0,
                highestScore: 0,
                lowestScore: 0,
                passPercentage: 0
            },
            
            // Timestamps
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            publishedAt: null
        };

        // Create quiz document
        const quizRef = await db.collection('quizzes').add(quiz);

        // Add questions to subcollection
        const questionsPromises = quizData.questions.map((question, index) => {
            return db.collection('quizzes').doc(quizRef.id).collection('questions').add({
                ...question,
                questionNumber: index + 1,
                quizId: quizRef.id,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        });

        await Promise.all(questionsPromises);

        // Update faculty stats
        await db.collection('users').doc(facultyId).update({
            'stats.quizzesCreated': admin.firestore.FieldValue.increment(1),
            'stats.totalQuestions': admin.firestore.FieldValue.increment(quizData.questions.length)
        });

        // Add to question bank if specified
        if (quizData.addToQuestionBank) {
            await addQuestionsToBank(facultyId, quizData.questions, quizData.subject);
        }

        return {
            success: true,
            quizId: quizRef.id,
            quizCode,
            message: 'Quiz created successfully'
        };

    } catch (error) {
        console.error('Error creating quiz:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Update Quiz
 * Faculty only - Updates existing quiz
 */
exports.updateQuiz = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'faculty') {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        const { quizId, updates } = data;

        // Verify ownership
        const quizDoc = await db.collection('quizzes').doc(quizId).get();
        if (!quizDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Quiz not found');
        }

        if (quizDoc.data().createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'You can only edit your own quizzes');
        }

        // Prevent editing if quiz is active and has submissions
        if (quizDoc.data().status === 'active' && quizDoc.data().stats.totalAttempts > 0) {
            throw new functions.https.HttpsError(
                'failed-precondition',
                'Cannot edit quiz that has active submissions'
            );
        }

        // Update quiz
        await db.collection('quizzes').doc(quizId).update({
            ...updates,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Update questions if provided
        if (updates.questions) {
            // Delete old questions
            const oldQuestions = await db.collection('quizzes')
                .doc(quizId)
                .collection('questions')
                .get();
            
            await Promise.all(oldQuestions.docs.map(doc => doc.ref.delete()));

            // Add new questions
            const questionPromises = updates.questions.map((question, index) => {
                return db.collection('quizzes').doc(quizId).collection('questions').add({
                    ...question,
                    questionNumber: index + 1,
                    quizId,
                    createdAt: admin.firestore.FieldValue.serverTimestamp()
                });
            });

            await Promise.all(questionPromises);
        }

        return { success: true, message: 'Quiz updated successfully' };

    } catch (error) {
        console.error('Error updating quiz:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Publish Quiz
 * Changes quiz status from draft to published
 */
exports.publishQuiz = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'faculty') {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        const { quizId } = data;

        const quizDoc = await db.collection('quizzes').doc(quizId).get();
        
        if (!quizDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Quiz not found');
        }

        if (quizDoc.data().createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        // Update quiz status
        await db.collection('quizzes').doc(quizId).update({
            status: 'published',
            isPublished: true,
            publishedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Send notifications to assigned students
        if (quizDoc.data().assignedTo && quizDoc.data().assignedTo.length > 0) {
            await notifyStudentsNewQuiz(quizDoc.data());
        }

        return { success: true, message: 'Quiz published successfully' };

    } catch (error) {
        console.error('Error publishing quiz:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Delete Quiz
 * Soft delete - archives the quiz
 */
exports.deleteQuiz = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'faculty') {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        const { quizId } = data;

        const quizDoc = await db.collection('quizzes').doc(quizId).get();
        
        if (!quizDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Quiz not found');
        }

        if (quizDoc.data().createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        // Soft delete
        await db.collection('quizzes').doc(quizId).update({
            status: 'archived',
            isPublished: false,
            archivedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return { success: true, message: 'Quiz archived successfully' };

    } catch (error) {
        console.error('Error deleting quiz:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Get Quiz for Student
 * Returns quiz with shuffled questions if enabled
 */
exports.getQuizForStudent = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { quizId } = data;
        const studentId = context.auth.uid;

        // Get quiz
        const quizDoc = await db.collection('quizzes').doc(quizId).get();
        
        if (!quizDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Quiz not found');
        }

        const quizData = quizDoc.data();

        // Check if quiz is published
        if (!quizData.isPublished) {
            throw new functions.https.HttpsError('unavailable', 'Quiz is not yet published');
        }

        // Check scheduling
        const now = admin.firestore.Timestamp.now();
        if (quizData.scheduledStartTime && quizData.scheduledStartTime > now) {
            throw new functions.https.HttpsError(
                'failed-precondition',
                'Quiz has not started yet'
            );
        }

        if (quizData.scheduledEndTime && quizData.scheduledEndTime < now) {
            throw new functions.https.HttpsError(
                'failed-precondition',
                'Quiz has ended'
            );
        }

        // Check access control
        if (quizData.assignmentType === 'specific' && 
            !quizData.assignedTo.includes(studentId)) {
            throw new functions.https.HttpsError(
                'permission-denied',
                'You are not assigned to this quiz'
            );
        }

        // Check attempt limit
        const submissionsSnapshot = await db.collection('submissions')
            .where('quizId', '==', quizId)
            .where('studentId', '==', studentId)
            .get();

        if (submissionsSnapshot.size >= quizData.maxAttempts) {
            throw new functions.https.HttpsError(
                'resource-exhausted',
                'Maximum attempts reached'
            );
        }

        // Get questions
        const questionsSnapshot = await db.collection('quizzes')
            .doc(quizId)
            .collection('questions')
            .get();

        let questions = questionsSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        // Remove correct answers
        questions = questions.map(q => {
            const { correctAnswer, explanation, ...safeQuestion } = q;
            return safeQuestion;
        });

        // Shuffle if enabled
        if (quizData.shuffleQuestions) {
            questions = shuffleArray(questions);
        }

        if (quizData.shuffleOptions) {
            questions = questions.map(q => {
                if (q.type === 'mcq' && q.options) {
                    return { ...q, options: shuffleArray(q.options) };
                }
                return q;
            });
        }

        return {
            success: true,
            quiz: {
                id: quizId,
                title: quizData.title,
                description: quizData.description,
                duration: quizData.duration,
                totalMarks: quizData.totalMarks,
                totalQuestions: questions.length,
                antiCheat: quizData.antiCheat
            },
            questions,
            attemptNumber: submissionsSnapshot.size + 1
        };

    } catch (error) {
        console.error('Error getting quiz:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Start Quiz Attempt
 * Creates a session for tracking student progress
 */
exports.startQuizAttempt = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { quizId } = data;
        const studentId = context.auth.uid;

        // Create attempt session
        const sessionRef = await db.collection('quizSessions').add({
            quizId,
            studentId,
            startedAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'in-progress',
            answers: {},
            tabSwitches: 0,
            suspiciousActivity: []
        });

        return {
            success: true,
            sessionId: sessionRef.id
        };

    } catch (error) {
        console.error('Error starting quiz:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Helper: Add questions to question bank
 */
async function addQuestionsToBank(facultyId, questions, subject) {
    try {
        const bankPromises = questions.map(question => {
            return db.collection('questionBank').add({
                ...question,
                createdBy: facultyId,
                subject,
                usageCount: 0,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        });

        await Promise.all(bankPromises);
    } catch (error) {
        console.error('Error adding to question bank:', error);
    }
}

/**
 * Helper: Notify students about new quiz
 */
async function notifyStudentsNewQuiz(quizData) {
    try {
        const notificationPromises = quizData.assignedTo.map(studentId => {
            return db.collection('notifications').add({
                recipientId: studentId,
                type: 'new_quiz',
                title: 'New Quiz Assigned',
                message: `${quizData.createdByName} has assigned you a new quiz: ${quizData.title}`,
                data: {
                    quizId: quizData.id,
                    quizTitle: quizData.title
                },
                read: false,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        });

        await Promise.all(notificationPromises);
    } catch (error) {
        console.error('Error notifying students:', error);
    }
}

/**
 * Scheduled Function: Activate scheduled quizzes
 */
exports.activateScheduledQuizzes = functions.pubsub
    .schedule('every 5 minutes')
    .onRun(async (context) => {
        try {
            const now = admin.firestore.Timestamp.now();

            // Find quizzes that should be activated
            const quizzesToActivate = await db.collection('quizzes')
                .where('status', '==', 'published')
                .where('scheduledStartTime', '<=', now)
                .get();

            const updatePromises = quizzesToActivate.docs.map(doc => {
                return doc.ref.update({
                    status: 'active',
                    updatedAt: admin.firestore.FieldValue.serverTimestamp()
                });
            });

            await Promise.all(updatePromises);

            console.log(`Activated ${quizzesToActivate.size} quizzes`);

            // Find quizzes that should be completed
            const quizzesToComplete = await db.collection('quizzes')
                .where('status', '==', 'active')
                .where('scheduledEndTime', '<=', now)
                .get();

            const completePromises = quizzesToComplete.docs.map(doc => {
                return doc.ref.update({
                    status: 'completed',
                    updatedAt: admin.firestore.FieldValue.serverTimestamp()
                });
            });

            await Promise.all(completePromises);

            console.log(`Completed ${quizzesToComplete.size} quizzes`);

            return null;
        } catch (error) {
            console.error('Error in activateScheduledQuizzes:', error);
            return null;
        }
    });
