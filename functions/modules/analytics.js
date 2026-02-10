/**
 * ========================================
 * ANALYTICS MODULE - Cloud Functions
 * ========================================
 * 
 * Generates analytics and insights for faculty and students
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();

/**
 * Callable Function: Get Faculty Analytics
 * Comprehensive analytics for faculty dashboard
 */
exports.getFacultyAnalytics = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'faculty') {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        const facultyId = context.auth.uid;
        const { timeRange } = data; // 'week', 'month', 'year', 'all'

        // Get faculty's quizzes
        const quizzesSnapshot = await db.collection('quizzes')
            .where('createdBy', '==', facultyId)
            .get();

        const quizIds = quizzesSnapshot.docs.map(doc => doc.id);

        if (quizIds.length === 0) {
            return {
                success: true,
                analytics: {
                    totalQuizzes: 0,
                    totalSubmissions: 0,
                    averageScore: 0,
                    studentEngagement: []
                }
            };
        }

        // Get all submissions for these quizzes
        const submissionsSnapshot = await db.collection('submissions')
            .where('quizId', 'in', quizIds.slice(0, 10)) // Firestore limit
            .get();

        const submissions = submissionsSnapshot.docs.map(doc => doc.data());

        // Calculate analytics
        const analytics = {
            // Overview stats
            totalQuizzes: quizzesSnapshot.size,
            publishedQuizzes: quizzesSnapshot.docs.filter(d => d.data().isPublished).length,
            totalSubmissions: submissions.length,
            uniqueStudents: new Set(submissions.map(s => s.studentId)).size,

            // Score analytics
            averageScore: calculateAverage(submissions.map(s => s.percentage)),
            highestScore: Math.max(...submissions.map(s => s.percentage), 0),
            lowestScore: Math.min(...submissions.map(s => s.percentage), 100),
            passRate: (submissions.filter(s => s.passed).length / submissions.length * 100) || 0,

            // Performance distribution
            scoreDistribution: calculateScoreDistribution(submissions),

            // Question difficulty analysis
            questionDifficulty: await analyzeQuestionDifficulty(quizIds, submissions),

            // Student engagement
            studentEngagement: calculateStudentEngagement(submissions),

            // Time-based trends
            trends: calculateTrends(submissions, timeRange),

            // Recent activity
            recentSubmissions: submissions
                .sort((a, b) => b.submittedAt - a.submittedAt)
                .slice(0, 10)
                .map(s => ({
                    studentName: s.studentName,
                    quizTitle: s.quizTitle,
                    score: s.percentage,
                    submittedAt: s.submittedAt
                }))
        };

        return { success: true, analytics };

    } catch (error) {
        console.error('Error getting faculty analytics:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Get Student Analytics
 * Performance analytics for student dashboard
 */
exports.getStudentAnalytics = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const studentId = context.auth.uid;

        // Get student's submissions
        const submissionsSnapshot = await db.collection('submissions')
            .where('studentId', '==', studentId)
            .orderBy('submittedAt', 'desc')
            .get();

        const submissions = submissionsSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        if (submissions.length === 0) {
            return {
                success: true,
                analytics: {
                    totalQuizzes: 0,
                    averageScore: 0,
                    strengths: [],
                    weaknesses: []
                }
            };
        }

        // Calculate analytics
        const analytics = {
            // Overview
            totalQuizzes: submissions.length,
            averageScore: calculateAverage(submissions.map(s => s.percentage)),
            highestScore: Math.max(...submissions.map(s => s.percentage)),
            lowestScore: Math.min(...submissions.map(s => s.percentage)),
            passRate: (submissions.filter(s => s.passed).length / submissions.length * 100),

            // Performance trends
            performanceTrend: submissions.map(s => ({
                date: s.submittedAt,
                score: s.percentage,
                quizTitle: s.quizTitle
            })),

            // Subject-wise performance
            subjectPerformance: analyzeSubjectPerformance(submissions),

            // Strengths and weaknesses
            strengths: identifyStrengths(submissions),
            weaknesses: identifyWeaknesses(submissions),

            // Time management
            averageTimePerQuestion: calculateAverageTimePerQuestion(submissions),

            // Rank and badges
            overallRank: await calculateStudentRank(studentId),
            badges: await getStudentBadges(studentId),

            // Recent activity
            recentQuizzes: submissions.slice(0, 5).map(s => ({
                quizTitle: s.quizTitle,
                score: s.percentage,
                passed: s.passed,
                submittedAt: s.submittedAt
            }))
        };

        return { success: true, analytics };

    } catch (error) {
        console.error('Error getting student analytics:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Get Quiz Analytics
 * Detailed analytics for a specific quiz
 */
exports.getQuizAnalytics = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
        }

        const { quizId } = data;

        // Get quiz
        const quizDoc = await db.collection('quizzes').doc(quizId).get();
        if (!quizDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Quiz not found');
        }

        const quizData = quizDoc.data();

        // Verify access
        if (context.auth.token.role === 'faculty' && quizData.createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        // Get submissions
        const submissionsSnapshot = await db.collection('submissions')
            .where('quizId', '==', quizId)
            .get();

        const submissions = submissionsSnapshot.docs.map(doc => doc.data());

        // Get questions
        const questionsSnapshot = await db.collection('quizzes')
            .doc(quizId)
            .collection('questions')
            .get();

        const questions = questionsSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        // Analyze each question
        const questionAnalytics = analyzeQuestions(questions, submissions);

        const analytics = {
            quizInfo: {
                title: quizData.title,
                totalQuestions: questions.length,
                totalMarks: quizData.totalMarks,
                duration: quizData.duration
            },
            overview: {
                totalAttempts: submissions.length,
                averageScore: calculateAverage(submissions.map(s => s.percentage)),
                highestScore: Math.max(...submissions.map(s => s.percentage), 0),
                lowestScore: Math.min(...submissions.map(s => s.percentage), 100),
                passRate: (submissions.filter(s => s.passed).length / submissions.length * 100) || 0
            },
            scoreDistribution: calculateScoreDistribution(submissions),
            questionAnalytics,
            topPerformers: submissions
                .sort((a, b) => b.score - a.score)
                .slice(0, 10)
                .map(s => ({
                    studentName: s.studentName,
                    score: s.percentage,
                    timeSpent: s.timeSpent
                })),
            antiCheatFlags: submissions.filter(s => s.flaggedForReview).length
        };

        return { success: true, analytics };

    } catch (error) {
        console.error('Error getting quiz analytics:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Get Leaderboard
 * Global or quiz-specific leaderboard
 */
exports.getLeaderboard = functions.https.onCall(async (data, context) => {
    try {
        const { type, quizId, institutionId, limit } = data;
        const maxLimit = Math.min(limit || 100, 100);

        let leaderboard = [];

        if (type === 'global') {
            // Global leaderboard based on total points
            const usersSnapshot = await db.collection('users')
                .where('role', '==', 'student')
                .orderBy('stats.totalPoints', 'desc')
                .limit(maxLimit)
                .get();

            leaderboard = usersSnapshot.docs.map((doc, index) => {
                const data = doc.data();
                return {
                    rank: index + 1,
                    studentId: doc.id,
                    studentName: data.displayName,
                    totalPoints: data.stats.totalPoints || 0,
                    averageScore: data.stats.averageScore || 0,
                    completedQuizzes: data.stats.completedQuizzes || 0
                };
            });

        } else if (type === 'quiz' && quizId) {
            // Quiz-specific leaderboard
            const submissionsSnapshot = await db.collection('submissions')
                .where('quizId', '==', quizId)
                .orderBy('score', 'desc')
                .limit(maxLimit)
                .get();

            leaderboard = submissionsSnapshot.docs.map((doc, index) => {
                const data = doc.data();
                return {
                    rank: index + 1,
                    studentId: data.studentId,
                    studentName: data.studentName,
                    score: data.score,
                    percentage: data.percentage,
                    timeSpent: data.timeSpent,
                    submittedAt: data.submittedAt
                };
            });

        } else if (type === 'institution' && institutionId) {
            // Institution-specific leaderboard
            const usersSnapshot = await db.collection('users')
                .where('role', '==', 'student')
                .where('profile.institution', '==', institutionId)
                .orderBy('stats.totalPoints', 'desc')
                .limit(maxLimit)
                .get();

            leaderboard = usersSnapshot.docs.map((doc, index) => {
                const data = doc.data();
                return {
                    rank: index + 1,
                    studentId: doc.id,
                    studentName: data.displayName,
                    totalPoints: data.stats.totalPoints || 0,
                    department: data.profile.department
                };
            });
        }

        return { success: true, leaderboard };

    } catch (error) {
        console.error('Error getting leaderboard:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

// ============================================
// HELPER FUNCTIONS
// ============================================

function calculateAverage(numbers) {
    if (numbers.length === 0) return 0;
    return numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

function calculateScoreDistribution(submissions) {
    const distribution = {
        '0-20': 0,
        '21-40': 0,
        '41-60': 0,
        '61-80': 0,
        '81-100': 0
    };

    submissions.forEach(s => {
        const percentage = s.percentage;
        if (percentage <= 20) distribution['0-20']++;
        else if (percentage <= 40) distribution['21-40']++;
        else if (percentage <= 60) distribution['41-60']++;
        else if (percentage <= 80) distribution['61-80']++;
        else distribution['81-100']++;
    });

    return distribution;
}

async function analyzeQuestionDifficulty(quizIds, submissions) {
    // Analyze which questions are most frequently answered incorrectly
    const questionStats = {};

    submissions.forEach(submission => {
        if (submission.gradingResult && submission.gradingResult.detailedResults) {
            submission.gradingResult.detailedResults.forEach(result => {
                if (!questionStats[result.questionId]) {
                    questionStats[result.questionId] = {
                        attempts: 0,
                        correct: 0,
                        incorrect: 0
                    };
                }
                questionStats[result.questionId].attempts++;
                if (result.isCorrect) {
                    questionStats[result.questionId].correct++;
                } else {
                    questionStats[result.questionId].incorrect++;
                }
            });
        }
    });

    // Calculate difficulty level
    Object.keys(questionStats).forEach(qId => {
        const stats = questionStats[qId];
        const successRate = (stats.correct / stats.attempts) * 100;
        
        if (successRate >= 80) stats.difficulty = 'Easy';
        else if (successRate >= 50) stats.difficulty = 'Medium';
        else stats.difficulty = 'Hard';
        
        stats.successRate = successRate;
    });

    return questionStats;
}

function calculateStudentEngagement(submissions) {
    const engagementByDate = {};

    submissions.forEach(s => {
        const date = new Date(s.submittedAt.toDate()).toISOString().split('T')[0];
        if (!engagementByDate[date]) {
            engagementByDate[date] = 0;
        }
        engagementByDate[date]++;
    });

    return Object.entries(engagementByDate).map(([date, count]) => ({
        date,
        submissions: count
    }));
}

function calculateTrends(submissions, timeRange) {
    // Calculate performance trends over time
    const sortedSubmissions = submissions.sort((a, b) => 
        a.submittedAt.toDate() - b.submittedAt.toDate()
    );

    return sortedSubmissions.map(s => ({
        date: s.submittedAt.toDate(),
        averageScore: s.percentage
    }));
}

function analyzeSubjectPerformance(submissions) {
    const subjectStats = {};

    submissions.forEach(s => {
        const subject = s.subject || 'General';
        if (!subjectStats[subject]) {
            subjectStats[subject] = {
                count: 0,
                totalScore: 0
            };
        }
        subjectStats[subject].count++;
        subjectStats[subject].totalScore += s.percentage;
    });

    return Object.entries(subjectStats).map(([subject, stats]) => ({
        subject,
        averageScore: stats.totalScore / stats.count,
        quizzesTaken: stats.count
    }));
}

function identifyStrengths(submissions) {
    // Identify topics/subjects where student performs well (>80%)
    const strengths = [];
    const subjectPerformance = analyzeSubjectPerformance(submissions);
    
    subjectPerformance.forEach(sp => {
        if (sp.averageScore >= 80) {
            strengths.push(sp.subject);
        }
    });

    return strengths;
}

function identifyWeaknesses(submissions) {
    // Identify topics/subjects where student needs improvement (<60%)
    const weaknesses = [];
    const subjectPerformance = analyzeSubjectPerformance(submissions);
    
    subjectPerformance.forEach(sp => {
        if (sp.averageScore < 60) {
            weaknesses.push(sp.subject);
        }
    });

    return weaknesses;
}

function calculateAverageTimePerQuestion(submissions) {
    if (submissions.length === 0) return 0;
    
    const avgTime = submissions.reduce((sum, s) => {
        return sum + (s.timeSpent / s.totalQuestions);
    }, 0) / submissions.length;

    return Math.round(avgTime);
}

async function calculateStudentRank(studentId) {
    try {
        const studentDoc = await db.collection('users').doc(studentId).get();
        const studentPoints = studentDoc.data().stats.totalPoints || 0;

        const higherRankedCount = await db.collection('users')
            .where('role', '==', 'student')
            .where('stats.totalPoints', '>', studentPoints)
            .get();

        return higherRankedCount.size + 1;
    } catch (error) {
        console.error('Error calculating rank:', error);
        return null;
    }
}

async function getStudentBadges(studentId) {
    // Logic to award badges based on achievements
    const userDoc = await db.collection('users').doc(studentId).get();
    return userDoc.data().stats.badges || [];
}

function analyzeQuestions(questions, submissions) {
    const questionAnalytics = [];

    questions.forEach(question => {
        const stats = {
            questionId: question.id,
            questionText: question.text,
            type: question.type,
            marks: question.marks,
            attempts: 0,
            correct: 0,
            incorrect: 0,
            skipped: 0,
            successRate: 0,
            averageTime: 0
        };

        submissions.forEach(submission => {
            const answer = submission.answers[question.id];
            const result = submission.gradingResult?.detailedResults?.find(
                r => r.questionId === question.id
            );

            if (result) {
                stats.attempts++;
                if (result.isCorrect) stats.correct++;
                else if (answer) stats.incorrect++;
                else stats.skipped++;
            }
        });

        if (stats.attempts > 0) {
            stats.successRate = (stats.correct / stats.attempts) * 100;
        }

        questionAnalytics.push(stats);
    });

    return questionAnalytics;
}
