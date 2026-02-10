/**
 * ========================================
 * IMPORT/EXPORT MODULE - Cloud Functions
 * ========================================
 * 
 * Handle bulk import of questions and export of results
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const XLSX = require('xlsx');
const csv = require('csv-parser');
const PDFDocument = require('pdfkit');

const db = admin.firestore();

/**
 * Callable Function: Import Questions from Excel/CSV
 */
exports.importQuestions = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'faculty') {
            throw new functions.https.HttpsError('permission-denied', 'Faculty access required');
        }

        const { fileData, fileType, subject, quizId } = data;

        // Parse file based on type
        let questions = [];

        if (fileType === 'xlsx' || fileType === 'excel') {
            questions = parseExcelQuestions(fileData);
        } else if (fileType === 'csv') {
            questions = parseCSVQuestions(fileData);
        } else {
            throw new functions.https.HttpsError('invalid-argument', 'Unsupported file type');
        }

        // Validate questions
        const validatedQuestions = questions.map(q => validateQuestion(q)).filter(q => q !== null);

        if (validatedQuestions.length === 0) {
            throw new functions.https.HttpsError('invalid-argument', 'No valid questions found');
        }

        // If quizId provided, add to quiz
        if (quizId) {
            const quizDoc = await db.collection('quizzes').doc(quizId).get();
            
            if (!quizDoc.exists) {
                throw new functions.https.HttpsError('not-found', 'Quiz not found');
            }

            if (quizDoc.data().createdBy !== context.auth.uid) {
                throw new functions.https.HttpsError('permission-denied', 'Not authorized');
            }

            // Add questions to quiz
            const addPromises = validatedQuestions.map(question => {
                return db.collection('quizzes')
                    .doc(quizId)
                    .collection('questions')
                    .add({
                        ...question,
                        quizId,
                        createdAt: admin.firestore.FieldValue.serverTimestamp()
                    });
            });

            await Promise.all(addPromises);

            // Update quiz total questions
            await db.collection('quizzes').doc(quizId).update({
                totalQuestions: admin.firestore.FieldValue.increment(validatedQuestions.length),
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });

        } else {
            // Add to question bank
            const bankPromises = validatedQuestions.map(question => {
                return db.collection('questionBank').add({
                    ...question,
                    createdBy: context.auth.uid,
                    subject,
                    usageCount: 0,
                    createdAt: admin.firestore.FieldValue.serverTimestamp()
                });
            });

            await Promise.all(bankPromises);
        }

        return {
            success: true,
            imported: validatedQuestions.length,
            message: `Successfully imported ${validatedQuestions.length} questions`
        };

    } catch (error) {
        console.error('Error importing questions:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Export Quiz Results to PDF
 */
exports.exportResultsToPDF = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'faculty') {
            throw new functions.https.HttpsError('permission-denied', 'Faculty access required');
        }

        const { quizId } = data;

        // Get quiz
        const quizDoc = await db.collection('quizzes').doc(quizId).get();
        
        if (!quizDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Quiz not found');
        }

        if (quizDoc.data().createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        const quizData = quizDoc.data();

        // Get submissions
        const submissionsSnapshot = await db.collection('submissions')
            .where('quizId', '==', quizId)
            .orderBy('score', 'desc')
            .get();

        const submissions = submissionsSnapshot.docs.map(doc => doc.data());

        // Generate PDF
        const pdfBuffer = await generateResultsPDF(quizData, submissions);

        // Upload to Firebase Storage
        const bucket = admin.storage().bucket();
        const fileName = `exports/quiz_results_${quizId}_${Date.now()}.pdf`;
        const file = bucket.file(fileName);

        await file.save(pdfBuffer, {
            metadata: {
                contentType: 'application/pdf'
            }
        });

        // Get download URL
        const downloadURL = await file.getSignedUrl({
            action: 'read',
            expires: Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        return {
            success: true,
            downloadURL: downloadURL[0],
            message: 'Results exported successfully'
        };

    } catch (error) {
        console.error('Error exporting results:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

/**
 * Callable Function: Export Results to Excel
 */
exports.exportResultsToExcel = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || context.auth.token.role !== 'faculty') {
            throw new functions.https.HttpsError('permission-denied', 'Faculty access required');
        }

        const { quizId } = data;

        // Get quiz and submissions
        const quizDoc = await db.collection('quizzes').doc(quizId).get();
        
        if (!quizDoc.exists) {
            throw new functions.https.HttpsError('not-found', 'Quiz not found');
        }

        if (quizDoc.data().createdBy !== context.auth.uid) {
            throw new functions.https.HttpsError('permission-denied', 'Not authorized');
        }

        const submissionsSnapshot = await db.collection('submissions')
            .where('quizId', '==', quizId)
            .get();

        const submissions = submissionsSnapshot.docs.map(doc => doc.data());

        // Create Excel workbook
        const workbook = XLSX.utils.book_new();

        // Summary sheet
        const summaryData = [
            ['Quiz Results Summary'],
            ['Quiz Title', quizDoc.data().title],
            ['Total Submissions', submissions.length],
            ['Average Score', (submissions.reduce((sum, s) => sum + s.percentage, 0) / submissions.length).toFixed(2) + '%'],
            [''],
            ['Student Name', 'Email', 'Score', 'Percentage', 'Grade', 'Status', 'Time Spent', 'Submitted At']
        ];

        submissions.forEach(s => {
            summaryData.push([
                s.studentName,
                s.studentEmail,
                s.score,
                s.percentage.toFixed(2) + '%',
                s.grade,
                s.passed ? 'Pass' : 'Fail',
                Math.floor(s.timeSpent / 60) + ' min',
                s.submittedAt.toDate().toLocaleString()
            ]);
        });

        const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

        // Convert to buffer
        const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

        // Upload to Firebase Storage
        const bucket = admin.storage().bucket();
        const fileName = `exports/quiz_results_${quizId}_${Date.now()}.xlsx`;
        const file = bucket.file(fileName);

        await file.save(excelBuffer, {
            metadata: {
                contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            }
        });

        const downloadURL = await file.getSignedUrl({
            action: 'read',
            expires: Date.now() + 7 * 24 * 60 * 60 * 1000
        });

        return {
            success: true,
            downloadURL: downloadURL[0],
            message: 'Results exported to Excel successfully'
        };

    } catch (error) {
        console.error('Error exporting to Excel:', error);
        throw new functions.https.HttpsError('internal', error.message);
    }
});

// ============================================
// HELPER FUNCTIONS
// ============================================

function parseExcelQuestions(fileData) {
    try {
        const workbook = XLSX.read(fileData, { type: 'base64' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(worksheet);

        return data.map(row => ({
            type: row.Type || row.type || 'mcq',
            text: row.Question || row.question || '',
            options: [
                row.OptionA || row.optionA,
                row.OptionB || row.optionB,
                row.OptionC || row.optionC,
                row.OptionD || row.optionD
            ].filter(Boolean),
            correctAnswer: row.CorrectAnswer || row.correctAnswer || '',
            explanation: row.Explanation || row.explanation || '',
            marks: parseInt(row.Marks || row.marks) || 1,
            difficulty: row.Difficulty || row.difficulty || 'medium',
            subject: row.Subject || row.subject || ''
        }));
    } catch (error) {
        console.error('Error parsing Excel:', error);
        return [];
    }
}

function parseCSVQuestions(fileData) {
    // Similar to parseExcelQuestions but for CSV
    // Implementation would use csv-parser
    return [];
}

function validateQuestion(question) {
    if (!question.text || question.text.trim() === '') {
        return null;
    }

    if (question.type === 'mcq' && (!question.options || question.options.length < 2)) {
        return null;
    }

    if (!question.correctAnswer) {
        return null;
    }

    return question;
}

async function generateResultsPDF(quizData, submissions) {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument();
            const buffers = [];

            doc.on('data', buffers.push.bind(buffers));
            doc.on('end', () => {
                const pdfBuffer = Buffer.concat(buffers);
                resolve(pdfBuffer);
            });

            // Title
            doc.fontSize(20).text('Quiz Results Report', { align: 'center' });
            doc.moveDown();

            // Quiz Info
            doc.fontSize(12).text(`Quiz: ${quizData.title}`);
            doc.text(`Total Submissions: ${submissions.length}`);
            doc.text(`Average Score: ${(submissions.reduce((sum, s) => sum + s.percentage, 0) / submissions.length).toFixed(2)}%`);
            doc.moveDown();

            // Results Table
            doc.fontSize(10).text('Student Results:', { underline: true });
            doc.moveDown(0.5);

            submissions.forEach((s, index) => {
                doc.text(`${index + 1}. ${s.studentName} - Score: ${s.percentage.toFixed(2)}% (${s.passed ? 'Pass' : 'Fail'})`);
            });

            doc.end();
        } catch (error) {
            reject(error);
        }
    });
}
