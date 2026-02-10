/**
 * ========================================
 * FIREBASE CLOUD FUNCTIONS - MAIN INDEX
 * ========================================
 * 
 * QuizMaster Backend API
 * Serverless functions for handling business logic, security, and scalability
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

// Initialize Firebase Admin SDK
admin.initializeApp();

// Export all function modules
exports.auth = require('./modules/auth');
exports.quiz = require('./modules/quiz');
exports.submission = require('./modules/submission');
exports.analytics = require('./modules/analytics');
exports.admin = require('./modules/admin');
exports.notifications = require('./modules/notifications');
exports.security = require('./modules/security');
exports.imports = require('./modules/imports');
exports.exports = require('./modules/exports');
exports.proctoring = require('./modules/proctoring');
exports.scheduler = require('./modules/scheduler');

// Global error handler
process.on('unhandledRejection', (error) => {
    console.error('Unhandled promise rejection:', error);
});
