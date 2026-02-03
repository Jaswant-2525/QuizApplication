/**
 * ========================================
 * MAIN APPLICATION ENTRY - app.js
 * ========================================
 * 
 * Central entry point for the QuizVerse application.
 * This file detects the current page and initializes
 * the appropriate module.
 * 
 * Import this file once in each HTML page to auto-initialize.
 */

// Import all modules
import { initLoginPage, initSignupPage, checkAuth, logoutUser } from './auth.js';
import { initStudentDashboard, initQuizzesPage } from './student.js';
import { initFacultyDashboard, initCreateQuizPage } from './faculty.js';
import { initLeaderboardPage } from './leaderboard.js';

// ============================================
// 🔍 PAGE DETECTION & AUTO-INITIALIZATION
// ============================================

/**
 * Detect current page and initialize appropriate module
 */
const initializeApp = () => {
    const currentPage = window.location.pathname.split('/').pop().toLowerCase();
    
    console.log(`📄 Current page: ${currentPage}`);
    
    switch (currentPage) {
        // Authentication pages
        case 'login.html':
        case 'login':
            initLoginPage();
            break;
            
        case 'signup.html':
        case 'signup':
            initSignupPage();
            break;
            
        // Student pages
        case 'dashboard.html':
        case 'dashboard':
            initStudentDashboard();
            break;
            
        case 'quizes.html':
        case 'quizes':
            initQuizzesPage();
            break;
            
        case 'leadersboard.html':
        case 'leadersboard':
            initLeaderboardPage();
            break;
            
        // Faculty pages
        case 'faculty_dashbaord.html':
        case 'faculty_dashbaord':
            initFacultyDashboard();
            break;
            
        case 'create_quiz.html':
        case 'create_quiz':
            initCreateQuizPage();
            break;
            
        // Default/Home page
        case 'home.html':
        case 'home':
        case '':
        case 'index.html':
            console.log('🏠 Home page - no initialization needed');
            break;
            
        default:
            console.log('📄 Unknown page - no specific initialization');
    }
};

// ============================================
// 🚀 RUN ON DOM READY
// ============================================

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

// ============================================
// 📤 EXPORT FOR MANUAL USE
// ============================================

export {
    initLoginPage,
    initSignupPage,
    initStudentDashboard,
    initQuizzesPage,
    initFacultyDashboard,
    initCreateQuizPage,
    initLeaderboardPage,
    checkAuth,
    logoutUser
};

console.log("🚀 QuizVerse App loaded!");
