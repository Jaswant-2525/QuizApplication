/**
 * ========================================
 * SUBMISSION MODULE - Cloud Functions
 * ========================================
 * 
 * Handles quiz submissions, auto-grading, and result processing
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();

/**
 * Callable Function: Submit Quiz
 * Student submits their quiz answers
 */
exports.submitQuiz = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { quizId, sessionId, answers, timeSpent, tabSwitches, suspiciousActivity } = data;
        const studentId = context.auth.uid;

        // Verify session
        const sessionDoc = await db.collection('quizSessions').doc(sessionId).get();
        if (!sessionDoc.exists || sessionDoc.data().studentId !== studentId) {
            throw new functions.https.HttpsError('permission-denied', 'Invalid session');
        }

        // Get quiz and questions
        const quizDoc = await db.collection('quizzes').doc(quizId).get();
        if (!quizDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Quiz not found');
        }

        const quizData = quizDoc.data();
        const questionsSnapshot = await db.collection('quizzes')
            .doc(quizId)
            .collection('questions')
            .get();

        const questions = questionsSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        // Grade the submission
        const gradingResult = await gradeSubmission(questions, answers, quizData);

        // Get student data
        const studentDoc = await db.collection('users').doc(studentId).get();
        const studentData = studentDoc.data();

        // Create submission document
        const submission = {
            quizId,
            sessionId,
            studentId,
            studentName: studentData.displayName,
            studentEmail: studentData.email,
            
            // Quiz info
            quizTitle: quizData.title,
            createdBy: quizData.createdBy,
            createdByName: quizData.createdByName,
            
            // Submission details
            answers,
            gradingResult,
            
            // Scoring
            totalQuestions: questions.length,
            correctAnswers: gradingResult.correctAnswers,
            incorrectAnswers: gradingResult.incorrectAnswers,
            unanswered: gradingResult.unanswered,
            score: gradingResult.score,
            percentage: gradingResult.percentage,
            passed: gradingResult.passed,
            grade: gradingResult.grade,
            
            // Time and behavior
            timeSpent, // in seconds
            tabSwitches: tabSwitches || 0,
            suspiciousActivity: suspiciousActivity || [],
            flaggedForReview: (tabSwitches > 3 || suspiciousActivity.length > 0),
            
            // Status
            status: 'graded', // graded, pending_manual_review, reviewed
            submittedAt: admin.firestore.FieldValue.serverTimestamp(),
            gradedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        const submissionRef = await db.collection('submissions').add(submission);

        // Update session
        await db.collection('quizSessions').doc(sessionId).update({
            status: 'completed',
            completedAt: admin.firestore.FieldValue.serverTimestamp(),
            submissionId: submissionRef.id
        });

        // Update quiz stats
        await updateQuizStats(quizId, gradingResult.score);

        // Update student stats
        await updateStudentStats(studentId, gradingResult);

        // Send notification to student
        await notifyStudentResult(studentId, quizData.title, gradingResult);

        return {
            success: true,
            submissionId: submissionRef.id,
            result: {
                score: gradingResult.score,
                percentage: gradingResult.percentage,
                passed: gradingResult.passed,
                grade: gradingResult.grade,
                correctAnswers: gradingResult.correctAnswers,
                totalQuestions: questions.length
            },
            showAnswers: quizData.showCorrectAnswers,
            detailedResults: quizData.showCorrectAnswers ? gradingResult.detailedResults : null
        };

    } catch (error) {
        console.error('Error submitting quiz:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Save Progress
 * Auto-save student's answers during quiz
 */
exports.saveQuizProgress = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { sessionId, answers, tabSwitches } = data;
        const studentId = context.auth.uid;

        // Verify session
        const sessionDoc = await db.collection('quizSessions').doc(sessionId).get();
        if (!sessionDoc.exists || sessionDoc.data().studentId !== studentId) {
            throw new functions.https.HttpsError('permission-denied', 'Invalid session');
        }

        // Update session with current progress
        await db.collection('quizSessions').doc(sessionId).update({
            answers,
            tabSwitches: tabSwitches || 0,
            lastSaved: admin.firestore.FieldValue.serverTimestamp()
        });

        return { success: true, message: 'Progress saved' };

    } catch (error) {
        console.error('Error saving progress:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Get Submission Details
 * Retrieve detailed submission with answers and feedback
 */
exports.getSubmission = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { submissionId } = data;

        const submissionDoc = await db.collection('submissions').doc(submissionId).get();
        
        if (!submissionDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Submission not found');
        }

        const submission = submissionDoc.data();

        // Check access permission
        const userRole = context.auth.token.role;
        if (userRole === 'student' && submission.studentId !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        if (userRole === 'faculty' && submission.createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        return {
            success: true,
            submission: {
                id: submissionId,
                ...submission
            }
        };

    } catch (error) {
        console.error('Error getting submission:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Manual Grading
 * Faculty manually grades descriptive/coding answers
 */
exports.manualGrading = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'faculty') {
            throw new functions.https.HttpsError('permission-denied', 'Only faculty can manually grade');
        }

        const { submissionId, questionId, marks, feedback } = data;

        // Get submission
        const submissionDoc = await db.collection('submissions').doc(submissionId).get();
        if (!submissionDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Submission not found');
        }

        const submission = submissionDoc.data();

        // Verify ownership
        if (submission.createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        // Update manual grading
        const manualGrades = submission.manualGrades || {};
        manualGrades[questionId] = {
            marks,
            feedback,
            gradedBy: context.auth.uid,
            gradedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        // Recalculate total score
        let totalManualMarks = 0;
        Object.values(manualGrades).forEach(grade => {
            totalManualMarks += grade.marks || 0;
        });

        const updatedScore = submission.gradingResult.autoGradedScore + totalManualMarks;
        const percentage = (updatedScore / submission.gradingResult.totalMarks) * 100;

        await db.collection('submissions').doc(submissionId).update({
            manualGrades,
            score: updatedScore,
            percentage,
            passed: percentage >= submission.gradingResult.passingPercentage,
            status: 'reviewed',
            reviewedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Notify student
        await db.collection('notifications').add({
            recipientId: submission.studentId,
            type: 'quiz_graded',
            title: 'Quiz Graded',
            message: `Your quiz "${submission.quizTitle}" has been graded by the faculty.`,
            data: { submissionId },
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return { success: true, message: 'Manual grading completed', score: updatedScore };

    } catch (error) {
        console.error('Error in manual grading:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Helper: Grade submission automatically
 */
async function gradeSubmission(questions, answers, quizData) {
    let correctAnswers = 0;
    let incorrectAnswers = 0;
    let unanswered = 0;
    let score = 0;
    const detailedResults = [];

    for (const question of questions) {
        const studentAnswer = answers[question.id];
        let isCorrect = false;
        let earnedMarks = 0;

        if (!studentAnswer) {
            unanswered++;
            detailedResults.push({
                questionId: question.id,
                questionText: question.text,
                studentAnswer: null,
                correctAnswer: question.correctAnswer,
                isCorrect: false,
                earnedMarks: 0,
                explanation: question.explanation
            });
            continue;
        }

        // Auto-grade based on question type
        switch (question.type) {
            case 'mcq':
            case 'true-false':
                isCorrect = studentAnswer === question.correctAnswer;
                break;

            case 'fill-blank':
                isCorrect = normalizeAnswer(studentAnswer) === 
                           normalizeAnswer(question.correctAnswer);
                break;

            case 'multi-select':
                isCorrect = arraysEqual(
                    studentAnswer.sort(), 
                    question.correctAnswers.sort()
                );
                break;

            case 'descriptive':
            case 'coding':
                // Manual grading required
                detailedResults.push({
                    questionId: question.id,
                    questionText: question.text,
                    studentAnswer,
                    requiresManualGrading: true,
                    earnedMarks: 0
                });
                continue;

            default:
                break;
        }

        if (isCorrect) {
            correctAnswers++;
            earnedMarks = question.marks || (quizData.totalMarks / questions.length);
            score += earnedMarks;
        } else {
            incorrectAnswers++;
            if (quizData.negativeMarking) {
                earnedMarks = -(quizData.negativeMarks || 0);
                score += earnedMarks;
            }
        }

        detailedResults.push({
            questionId: question.id,
            questionText: question.text,
            studentAnswer,
            correctAnswer: question.correctAnswer,
            isCorrect,
            earnedMarks,
            explanation: question.explanation
        });
    }

    // Calculate percentage and grade
    const percentage = (score / quizData.totalMarks) * 100;
    const passed = percentage >= (quizData.passingMarks / quizData.totalMarks * 100);
    const grade = calculateGrade(percentage);

    return {
        correctAnswers,
        incorrectAnswers,
        unanswered,
        score: Math.max(0, score), // Ensure score doesn't go negative
        percentage: Math.max(0, percentage),
        passed,
        grade,
        detailedResults,
        autoGradedScore: score,
        totalMarks: quizData.totalMarks,
        passingPercentage: (quizData.passingMarks / quizData.totalMarks * 100)
    };
}

/**
 * Helper: Update quiz statistics
 */
async function updateQuizStats(quizId, score) {
    const quizRef = db.collection('quizzes').doc(quizId);
    const quizDoc = await quizRef.get();
    const quizData = quizDoc.data();

    const stats = quizData.stats || {};
    const totalAttempts = (stats.totalAttempts || 0) + 1;
    const currentAverage = stats.averageScore || 0;
    const newAverage = ((currentAverage * (totalAttempts - 1)) + score) / totalAttempts;

    await quizRef.update({
        'stats.totalAttempts': admin.firestore.FieldValue.increment(1),
        'stats.averageScore': newAverage,
        'stats.highestScore': Math.max(stats.highestScore || 0, score),
        'stats.lowestScore': Math.min(stats.lowestScore || Infinity, score)
    });
}

/**
 * Helper: Update student statistics
 */
async function updateStudentStats(studentId, gradingResult) {
    await db.collection('users').doc(studentId).update({
        'stats.completedQuizzes': admin.firestore.FieldValue.increment(1),
        'stats.totalPoints': admin.firestore.FieldValue.increment(gradingResult.score),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
}

/**
 * Helper: Notify student about result
 */
async function notifyStudentResult(studentId, quizTitle, result) {
    await db.collection('notifications').add({
        recipientId: studentId,
        type: 'quiz_result',
        title: 'Quiz Completed',
        message: `You scored ${result.percentage.toFixed(1)}% in "${quizTitle}"`,
        data: {
            score: result.score,
            percentage: result.percentage,
            passed: result.passed
        },
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
}

/**
 * Helper: Normalize answer for comparison
 */
function normalizeAnswer(answer) {
    if (typeof answer !== 'string') return answer;
    return answer.toLowerCase().trim().replace(/\s+/g, ' ');
}

/**
 * Helper: Compare arrays
 */
function arraysEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

/**
 * Helper: Calculate letter grade
 */
function calculateGrade(percentage) {
    if (percentage >= 90) return 'A+';
    if (percentage >= 80) return 'A';
    if (percentage >= 70) return 'B';
    if (percentage >= 60) return 'C';
    if (percentage >= 50) return 'D';
    return 'F';
}

/**
 * Trigger: Auto-submit quizzes when time expires
 */
exports.autoSubmitExpiredSessions = functions.pubsub
    .schedule('every 1 minutes')
    .onRun(async (context) => {
        try {
            // Find sessions that have exceeded quiz duration
            const expiredSessions = await db.collection('quizSessions')
                .where('status', '==', 'in-progress')
                .get();

            for (const sessionDoc of expiredSessions.docs) {
                const session = sessionDoc.data();
                const startedAt = session.startedAt.toDate();
                
                // Get quiz to check duration
                const quizDoc = await db.collection('quizzes').doc(session.quizId).get();
                const quizData = quizDoc.data();
                
                const durationMs = quizData.duration * 60 * 1000;
                const now = Date.now();
                
                if (now - startedAt.getTime() > durationMs) {
                    // Auto-submit
                    console.log(`Auto-submitting expired session: ${sessionDoc.id}`);
                    
                    // Call submit function with current answers
                    // This would normally be done via the submitQuiz callable function
                    // For scheduler, we'll directly create the submission
                    const answers = session.answers || {};
                    
                    // ... submission logic similar to submitQuiz
                }
            }

            return null;
        } catch (error) {
            console.error('Error in autoSubmitExpiredSessions:', error);
            return null;
        }
    });
