/**
 * ========================================
 * CLOUD FUNCTIONS API CLIENT - api.js
 * ========================================
 * 
 * Centralized module for calling Firebase Cloud Functions
 * Handles all backend API calls with proper error handling,
 * loading states, and response formatting
 */

import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js";
import { app } from './firebase-config.js';

// Initialize Cloud Functions
const functions = getFunctions(app);

// ============================================
// 🔐 AUTHENTICATION APIs
// ============================================

/**
 * Register a new faculty member
 * @param {Object} data - { email, password, name, institution }
 * @returns {Promise<Object>} Registration result
 */
export const registerFaculty = async (data) => {
    const callable = httpsCallable(functions, 'auth-registerFaculty');
    return await callFunction(callable, data);
};

/**
 * Update user role (admin only)
 * @param {Object} data - { userId, role }
 * @returns {Promise<Object>} Update result
 */
export const updateUserRole = async (data) => {
    const callable = httpsCallable(functions, 'auth-updateUserRole');
    return await callFunction(callable, data);
};

/**
 * Generate custom token for user
 * @param {Object} data - { userId }
 * @returns {Promise<Object>} Token result
 */
export const generateCustomToken = async (data) => {
    const callable = httpsCallable(functions, 'auth-generateCustomToken');
    return await callFunction(callable, data);
};

// ============================================
// 📝 QUIZ MANAGEMENT APIs
// ============================================

/**
 * Create a new quiz
 * @param {Object} quizData - Complete quiz data
 * @returns {Promise<Object>} Created quiz
 */
export const createQuiz = async (quizData) => {
    const callable = httpsCallable(functions, 'quiz-createQuiz');
    return await callFunction(callable, quizData);
};

/**
 * Update existing quiz
 * @param {Object} data - { quizId, updates }
 * @returns {Promise<Object>} Updated quiz
 */
export const updateQuiz = async (data) => {
    const callable = httpsCallable(functions, 'quiz-updateQuiz');
    return await callFunction(callable, data);
};

/**
 * Publish a quiz
 * @param {Object} data - { quizId }
 * @returns {Promise<Object>} Published quiz
 */
export const publishQuiz = async (data) => {
    const callable = httpsCallable(functions, 'quiz-publishQuiz');
    return await callFunction(callable, data);
};

/**
 * Delete a quiz
 * @param {Object} data - { quizId }
 * @returns {Promise<Object>} Delete result
 */
export const deleteQuiz = async (data) => {
    const callable = httpsCallable(functions, 'quiz-deleteQuiz');
    return await callFunction(callable, data);
};

/**
 * Get quiz for student (with access control)
 * @param {Object} data - { quizId }
 * @returns {Promise<Object>} Quiz data
 */
export const getQuizForStudent = async (data) => {
    const callable = httpsCallable(functions, 'quiz-getQuizForStudent');
    return await callFunction(callable, data);
};

/**
 * Start quiz attempt
 * @param {Object} data - { quizId }
 * @returns {Promise<Object>} Attempt data with session
 */
export const startQuizAttempt = async (data) => {
    const callable = httpsCallable(functions, 'quiz-startQuizAttempt');
    return await callFunction(callable, data);
};

// ============================================
// 📤 SUBMISSION APIs
// ============================================

/**
 * Submit quiz answers
 * @param {Object} data - { quizId, sessionId, answers, timeTaken }
 * @returns {Promise<Object>} Submission result with grading
 */
export const submitQuiz = async (data) => {
    const callable = httpsCallable(functions, 'submission-submitQuiz');
    return await callFunction(callable, data);
};

/**
 * Save quiz progress (auto-save)
 * @param {Object} data - { sessionId, answers, currentQuestionIndex }
 * @returns {Promise<Object>} Save result
 */
export const saveQuizProgress = async (data) => {
    const callable = httpsCallable(functions, 'submission-saveQuizProgress');
    return await callFunction(callable, data);
};

/**
 * Get submission details
 * @param {Object} data - { submissionId }
 * @returns {Promise<Object>} Submission data
 */
export const getSubmission = async (data) => {
    const callable = httpsCallable(functions, 'submission-getSubmission');
    return await callFunction(callable, data);
};

/**
 * Manual grading for subjective questions
 * @param {Object} data - { submissionId, questionId, points, feedback }
 * @returns {Promise<Object>} Grading result
 */
export const manualGrading = async (data) => {
    const callable = httpsCallable(functions, 'submission-manualGrading');
    return await callFunction(callable, data);
};

// ============================================
// 📊 ANALYTICS APIs
// ============================================

/**
 * Get faculty analytics dashboard
 * @param {Object} data - { timeRange }
 * @returns {Promise<Object>} Faculty analytics
 */
export const getFacultyAnalytics = async (data = {}) => {
    const callable = httpsCallable(functions, 'analytics-getFacultyAnalytics');
    return await callFunction(callable, data);
};

/**
 * Get student analytics dashboard
 * @returns {Promise<Object>} Student analytics
 */
export const getStudentAnalytics = async () => {
    const callable = httpsCallable(functions, 'analytics-getStudentAnalytics');
    return await callFunction(callable, {});
};

/**
 * Get quiz-specific analytics
 * @param {Object} data - { quizId }
 * @returns {Promise<Object>} Quiz analytics
 */
export const getQuizAnalytics = async (data) => {
    const callable = httpsCallable(functions, 'analytics-getQuizAnalytics');
    return await callFunction(callable, data);
};

/**
 * Get leaderboard
 * @param {Object} data - { type, quizId, limit }
 * @returns {Promise<Object>} Leaderboard data
 */
export const getLeaderboard = async (data) => {
    const callable = httpsCallable(functions, 'analytics-getLeaderboard');
    return await callFunction(callable, data);
};

// ============================================
// 👨‍💼 ADMIN APIs
// ============================================

/**
 * Get all users (admin only)
 * @param {Object} data - { role, status, limit }
 * @returns {Promise<Object>} Users list
 */
export const getAllUsers = async (data = {}) => {
    const callable = httpsCallable(functions, 'admin-getAllUsers');
    return await callFunction(callable, data);
};

/**
 * Approve faculty registration
 * @param {Object} data - { userId }
 * @returns {Promise<Object>} Approval result
 */
export const approveFaculty = async (data) => {
    const callable = httpsCallable(functions, 'admin-approveFaculty');
    return await callFunction(callable, data);
};

/**
 * Suspend/unsuspend user
 * @param {Object} data - { userId, reason }
 * @returns {Promise<Object>} Suspension result
 */
export const suspendUser = async (data) => {
    const callable = httpsCallable(functions, 'admin-suspendUser');
    return await callFunction(callable, data);
};

/**
 * Get system statistics
 * @returns {Promise<Object>} System stats
 */
export const getSystemStats = async () => {
    const callable = httpsCallable(functions, 'admin-getSystemStats');
    return await callFunction(callable, {});
};

/**
 * Broadcast announcement
 * @param {Object} data - { title, message, recipients }
 * @returns {Promise<Object>} Broadcast result
 */
export const broadcastAnnouncement = async (data) => {
    const callable = httpsCallable(functions, 'admin-broadcastAnnouncement');
    return await callFunction(callable, data);
};

// ============================================
// 🔔 NOTIFICATION APIs
// ============================================

/**
 * Get user notifications
 * @param {Object} data - { limit, unreadOnly }
 * @returns {Promise<Object>} Notifications list
 */
export const getNotifications = async (data = {}) => {
    const callable = httpsCallable(functions, 'notifications-getNotifications');
    return await callFunction(callable, data);
};

/**
 * Mark notification as read
 * @param {Object} data - { notificationId }
 * @returns {Promise<Object>} Update result
 */
export const markNotificationRead = async (data) => {
    const callable = httpsCallable(functions, 'notifications-markNotificationRead');
    return await callFunction(callable, data);
};

// ============================================
// 🔒 SECURITY APIs
// ============================================

/**
 * Report tab switch event
 * @param {Object} data - { sessionId, timestamp }
 * @returns {Promise<Object>} Report result
 */
export const reportTabSwitch = async (data) => {
    const callable = httpsCallable(functions, 'security-reportTabSwitch');
    return await callFunction(callable, data);
};

/**
 * Report copy/paste event
 * @param {Object} data - { sessionId, type, timestamp }
 * @returns {Promise<Object>} Report result
 */
export const reportCopyPaste = async (data) => {
    const callable = httpsCallable(functions, 'security-reportCopyPaste');
    return await callFunction(callable, data);
};

/**
 * Verify fullscreen mode
 * @param {Object} data - { sessionId, isFullscreen }
 * @returns {Promise<Object>} Verification result
 */
export const verifyFullScreen = async (data) => {
    const callable = httpsCallable(functions, 'security-verifyFullScreen');
    return await callFunction(callable, data);
};

// ============================================
// 📥 IMPORT/EXPORT APIs
// ============================================

/**
 * Import questions from file
 * @param {Object} data - { fileUrl, format }
 * @returns {Promise<Object>} Import result
 */
export const importQuestions = async (data) => {
    const callable = httpsCallable(functions, 'imports-importQuestions');
    return await callFunction(callable, data);
};

/**
 * Export quiz results to PDF
 * @param {Object} data - { quizId }
 * @returns {Promise<Object>} Export URL
 */
export const exportResultsToPDF = async (data) => {
    const callable = httpsCallable(functions, 'exports-exportResultsToPDF');
    return await callFunction(callable, data);
};

/**
 * Export quiz results to Excel
 * @param {Object} data - { quizId }
 * @returns {Promise<Object>} Export URL
 */
export const exportResultsToExcel = async (data) => {
    const callable = httpsCallable(functions, 'exports-exportResultsToExcel');
    return await callFunction(callable, data);
};

// ============================================
// 🛠️ UTILITY FUNCTIONS
// ============================================

/**
 * Generic function caller with error handling
 * @param {Function} callable - Cloud function callable
 * @param {Object} data - Data to send
 * @returns {Promise<Object>} Function result
 */
async function callFunction(callable, data) {
    try {
        const result = await callable(data);
        return { success: true, data: result.data };
    } catch (error) {
        console.error('Cloud Function Error:', error);
        
        // Parse error message
        let errorMessage = 'An unexpected error occurred';
        
        if (error.code === 'unauthenticated') {
            errorMessage = 'You must be logged in to perform this action';
        } else if (error.code === 'permission-denied') {
            errorMessage = 'You do not have permission to perform this action';
        } else if (error.code === 'not-found') {
            errorMessage = 'The requested resource was not found';
        } else if (error.message) {
            errorMessage = error.message;
        }
        
        return { 
            success: false, 
            error: errorMessage,
            code: error.code 
        };
    }
}

/**
 * Show loading overlay
 */
export const showLoading = (message = 'Loading...') => {
    let overlay = document.getElementById('loadingOverlay');
    
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'loadingOverlay';
        overlay.innerHTML = `
            <div style="position: fixed; inset: 0; background: rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center; z-index: 9999; backdrop-filter: blur(4px);">
                <div style="background: white; padding: 2rem 3rem; border-radius: 16px; text-align: center; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);">
                    <div class="spinner" style="width: 48px; height: 48px; border: 4px solid #E5E7EB; border-top-color: #3B82F6; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 1rem;"></div>
                    <p style="font-size: 1rem; font-weight: 600; color: #1E293B;">${message}</p>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        
        // Add animation
        const style = document.createElement('style');
        style.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
        document.head.appendChild(style);
    } else {
        overlay.style.display = 'flex';
        overlay.querySelector('p').textContent = message;
    }
};

/**
 * Hide loading overlay
 */
export const hideLoading = () => {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
};

/**
 * Show toast notification
 * @param {string} message - Message to display
 * @param {string} type - Type: 'success', 'error', 'info', 'warning'
 */
export const showToast = (message, type = 'info') => {
    const colors = {
        success: '#10B981',
        error: '#EF4444',
        info: '#3B82F6',
        warning: '#F59E0B'
    };
    
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${colors[type]};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 12px;
        box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
        z-index: 10000;
        font-weight: 600;
        animation: slideIn 0.3s ease-out;
        max-width: 400px;
    `;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease-in';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
    
    // Add animations if not already added
    if (!document.getElementById('toastAnimations')) {
        const style = document.createElement('style');
        style.id = 'toastAnimations';
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(400px); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(400px); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }
};

console.log("✅ API client module loaded successfully");
