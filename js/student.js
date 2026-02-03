/**
 * ========================================
 * STUDENT MODULE - student.js
 * ========================================
 * 
 * Handles all student-specific functionality for QuizVerse:
 * - Dashboard (display user stats, profile data)
 * - Available Quizzes (fetch, filter, display)
 * - Take Quiz (answer selection, score calculation)
 * - Submit Quiz (save to submissions, update user stats)
 * 
 * Firebase v9+ Modular SDK
 */

import { 
    db, 
    auth,
    doc, 
    getDoc, 
    getDocs, 
    addDoc,
    updateDoc, 
    collection, 
    query, 
    where, 
    orderBy, 
    limit,
    Timestamp,
    increment,
    getCurrentUser,
    getUserProfile,
    formatTimestamp
} from './firebase-config.js';

import { checkAuth, logoutUser } from './auth.js';

// ============================================
// 📊 DASHBOARD FUNCTIONS
// ============================================

/**
 * Initialize the student dashboard
 * Fetches user profile and updates UI with real data
 */
export const initStudentDashboard = async () => {
    try {
        // Check auth and get user data
        const userData = await checkAuth('student');
        
        // Update welcome message
        updateWelcomeMessage(userData);
        
        // Update stats cards
        updateStatsCards(userData);
        
        // Update profile picture initials
        updateProfilePic(userData);
        
        // Load recent quizzes
        await loadRecentQuizzes(userData.uid);
        
        // Load mini leaderboard
        await loadMiniLeaderboard(userData);
        
        // Setup logout functionality
        setupLogoutButton();
        
        console.log("✅ Student dashboard initialized");
        
        return userData;
        
    } catch (error) {
        console.error("❌ Dashboard initialization error:", error);
    }
};

/**
 * Update the welcome message with user's name
 * @param {Object} userData - User profile data
 */
const updateWelcomeMessage = (userData) => {
    const welcomeText = document.querySelector('.welcome-text h1');
    if (welcomeText) {
        const firstName = userData.name.split(' ')[0];
        welcomeText.textContent = `Welcome back, ${firstName}! 👋`;
    }
};

/**
 * Update stats cards with real user data
 * @param {Object} userData - User profile data
 */
const updateStatsCards = (userData) => {
    const stats = userData.stats || { quizzesTaken: 0, avgScore: 0, points: 0 };
    
    const statValues = document.querySelectorAll('.stat-value');
    const statLabels = document.querySelectorAll('.stat-label');
    
    // Find and update stat cards by label
    statLabels.forEach((label, index) => {
        const labelText = label.textContent.toLowerCase();
        const valueEl = statValues[index];
        
        if (labelText.includes('quizzes') || labelText.includes('completed')) {
            valueEl.textContent = stats.quizzesTaken || 0;
        } else if (labelText.includes('average') || labelText.includes('score')) {
            valueEl.textContent = `${Math.round(stats.avgScore || 0)}%`;
        } else if (labelText.includes('points') || labelText.includes('total')) {
            valueEl.textContent = (stats.points || 0).toLocaleString();
        }
    });
};

/**
 * Update profile picture with user initials
 * @param {Object} userData - User profile data
 */
const updateProfilePic = (userData) => {
    const profilePic = document.querySelector('.profile-pic');
    if (profilePic) {
        const initials = userData.name
            .split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
        profilePic.textContent = initials;
    }
};

/**
 * Load user's recent quiz attempts
 * @param {string} uid - User ID
 */
const loadRecentQuizzes = async (uid) => {
    try {
        const recentGrid = document.querySelector('.recent-grid');
        if (!recentGrid) return;
        
        // Query user's recent submissions
        const submissionsRef = collection(db, "submissions");
        const q = query(
            submissionsRef,
            where("studentId", "==", uid),
            orderBy("submittedAt", "desc"),
            limit(4)
        );
        
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
            recentGrid.innerHTML = `
                <div style="grid-column: 1/-1; text-align: center; padding: 3rem; color: #64748B;">
                    <p style="font-size: 3rem; margin-bottom: 1rem;">📝</p>
                    <p>No quizzes taken yet. <a href="quizes.html" style="color: #3B82F6;">Browse available quizzes</a></p>
                </div>
            `;
            return;
        }
        
        // Fetch quiz details for each submission
        const submissions = [];
        for (const docSnap of querySnapshot.docs) {
            const submission = { id: docSnap.id, ...docSnap.data() };
            
            // Get quiz title
            const quizDoc = await getDoc(doc(db, "quizzes", submission.quizId));
            if (quizDoc.exists()) {
                submission.quizTitle = quizDoc.data().title;
                submission.quizDifficulty = quizDoc.data().difficulty;
            }
            submissions.push(submission);
        }
        
        // Generate HTML
        recentGrid.innerHTML = submissions.map((sub, index) => {
            const gradients = ['grad-blue', 'grad-pink', 'grad-green', 'grad-orange'];
            const gradient = gradients[index % 4];
            
            return `
                <div class="quiz-card">
                    <div class="card-header ${gradient}">
                        <div class="card-top-row">
                            <span class="category-badge">${sub.quizDifficulty || 'Quiz'}</span>
                            <span class="time-badge">⏱️ ${formatTimestamp(sub.submittedAt)}</span>
                        </div>
                        <div class="score-display">${sub.score}%</div>
                    </div>
                    <div class="card-body">
                        <h3 class="quiz-title">${sub.quizTitle || 'Quiz'}</h3>
                        <div class="card-progress-bg">
                            <div class="card-progress-fill" style="width: ${sub.score}%; background: ${getScoreColor(sub.score)};"></div>
                        </div>
                        <div class="card-stats">
                            <span class="stat-item success-text">✓ ${sub.correctAnswers || 0} Correct</span>
                            <span class="stat-item error-text">✕ ${sub.wrongAnswers || 0} Wrong</span>
                        </div>
                        <div class="card-footer-action">
                            <button class="review-btn" onclick="window.location.href='quizes.html'">Take More ▶</button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (error) {
        console.error("Error loading recent quizzes:", error);
    }
};

/**
 * Get color based on score
 * @param {number} score - Score percentage
 * @returns {string} Color code
 */
const getScoreColor = (score) => {
    if (score >= 80) return '#10B981'; // Green
    if (score >= 60) return '#3B82F6'; // Blue
    if (score >= 40) return '#F59E0B'; // Orange
    return '#EF4444'; // Red
};

/**
 * Load mini leaderboard for dashboard sidebar
 * @param {Object} currentUser - Current user data
 */
const loadMiniLeaderboard = async (currentUser) => {
    try {
        const leaderList = document.querySelector('.leader-list');
        if (!leaderList) return;
        
        // Query top 3 students
        const usersRef = collection(db, "users");
        const q = query(
            usersRef,
            where("role", "==", "student"),
            orderBy("stats.points", "desc"),
            limit(4)
        );
        
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
            leaderList.innerHTML = '<p style="text-align: center; color: #64748B;">No leaderboard data yet</p>';
            return;
        }
        
        const medals = ['🥇', '🥈', '🥉'];
        const colors = ['#F59E0B', '#94A3B8', '#F97316', '#3B82F6'];
        
        let html = '';
        let userFound = false;
        let rank = 0;
        
        querySnapshot.forEach((docSnap) => {
            const user = docSnap.data();
            rank++;
            
            const isCurrentUser = docSnap.id === currentUser.uid;
            if (isCurrentUser) userFound = true;
            
            const initials = user.name
                .split(' ')
                .map(n => n[0])
                .join('')
                .toUpperCase()
                .substring(0, 2);
            
            html += `
                <div class="leader-row ${isCurrentUser ? 'highlight' : ''}">
                    <div class="rank-icon" style="${rank > 3 ? 'font-size: 0.9rem; font-weight: 700; width: 32px;' : ''}">${rank <= 3 ? medals[rank-1] : rank}</div>
                    <div class="avatar" style="background: ${colors[(rank-1) % 4]}">${initials}</div>
                    <div class="leader-info">
                        <div class="leader-name" ${isCurrentUser ? 'style="color: #2563EB"' : ''}>${user.name}${isCurrentUser ? ' (You)' : ''}</div>
                        <div class="leader-pts">${(user.stats?.points || 0).toLocaleString()} pts</div>
                    </div>
                    <div class="status-dot ${Math.random() > 0.5 ? 'online' : ''}"></div>
                </div>
            `;
        });
        
        leaderList.innerHTML = html;
        
    } catch (error) {
        console.error("Error loading mini leaderboard:", error);
    }
};

// ============================================
// 📚 AVAILABLE QUIZZES PAGE
// ============================================

/**
 * Initialize the Available Quizzes page
 * Fetches all active quizzes and displays them as cards
 */
export const initQuizzesPage = async () => {
    try {
        // Check auth
        const userData = await checkAuth('student');
        
        // Update profile pic
        updateProfilePic(userData);
        
        // Load available quizzes
        await loadAvailableQuizzes(userData.uid);
        
        // Setup logout
        setupLogoutButton();
        
        console.log("✅ Quizzes page initialized");
        
        return userData;
        
    } catch (error) {
        console.error("❌ Quizzes page initialization error:", error);
    }
};

/**
 * Load and display all available (non-expired) quizzes
 * @param {string} uid - User ID (for checking if already taken)
 */
const loadAvailableQuizzes = async (uid) => {
    try {
        const quizGrid = document.querySelector('.quiz-grid');
        if (!quizGrid) return;
        
        // Show loading state
        quizGrid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 3rem;">
                <p style="font-size: 2rem; animation: pulse 1s infinite;">⏳</p>
                <p style="color: #64748B;">Loading quizzes...</p>
            </div>
        `;
        
        // Fetch all quizzes
        const quizzesRef = collection(db, "quizzes");
        const querySnapshot = await getDocs(quizzesRef);
        
        if (querySnapshot.empty) {
            quizGrid.innerHTML = `
                <div style="grid-column: 1/-1; text-align: center; padding: 3rem; color: #64748B;">
                    <p style="font-size: 3rem; margin-bottom: 1rem;">📭</p>
                    <p>No quizzes available at the moment.</p>
                </div>
            `;
            return;
        }
        
        const now = new Date();
        const quizzes = [];
        
        querySnapshot.forEach((docSnap) => {
            const quiz = { id: docSnap.id, ...docSnap.data() };
            
            // Filter out expired quizzes
            const endTime = quiz.timing?.end?.toDate ? quiz.timing.end.toDate() : new Date(quiz.timing?.end);
            
            if (endTime > now) {
                quizzes.push(quiz);
            }
        });
        
        if (quizzes.length === 0) {
            quizGrid.innerHTML = `
                <div style="grid-column: 1/-1; text-align: center; padding: 3rem; color: #64748B;">
                    <p style="font-size: 3rem; margin-bottom: 1rem;">⌛</p>
                    <p>All quizzes have expired. Check back later!</p>
                </div>
            `;
            return;
        }
        
        // Generate quiz cards
        const gradients = ['grad-blue', 'grad-pink', 'grad-green', 'grad-orange', 'grad-darkblue', 'grad-red'];
        const difficultyColors = {
            'Easy': '#16A34A',
            'Intermediate': '#0284C7',
            'Medium': '#0284C7',
            'Hard': '#DC2626'
        };
        
        quizGrid.innerHTML = quizzes.map((quiz, index) => {
            const gradient = gradients[index % gradients.length];
            const diffColor = difficultyColors[quiz.difficulty] || '#64748B';
            const questionCount = quiz.questions?.length || 0;
            
            return `
                <div class="quiz-card" data-quiz-id="${quiz.id}">
                    <div class="card-header ${gradient}">
                        <div class="card-top-row">
                            <span class="category-badge">${quiz.category || 'Quiz'}</span>
                            <span class="difficulty-badge" style="color: ${diffColor}">${quiz.difficulty || 'Medium'}</span>
                        </div>
                        <div class="rating">⭐ ${(4 + Math.random()).toFixed(1)}</div>
                    </div>
                    <div class="card-body">
                        <h3 class="quiz-title">${quiz.title}</h3>
                        <p class="quiz-desc">${quiz.description || 'Test your knowledge with this quiz!'}</p>
                        <div class="meta-info">
                            <span class="meta-item">❓ ${questionCount} Questions</span>
                            <span class="meta-item">⏱️ ${questionCount * 2} min</span>
                        </div>
                        <div class="card-footer">
                            <span class="people-taken">👥 ${Math.floor(Math.random() * 1000) + 100} taken</span>
                            <button class="start-btn" onclick="startQuiz('${quiz.id}')">Start Quiz ▶</button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (error) {
        console.error("Error loading quizzes:", error);
        const quizGrid = document.querySelector('.quiz-grid');
        if (quizGrid) {
            quizGrid.innerHTML = `
                <div style="grid-column: 1/-1; text-align: center; padding: 3rem; color: #EF4444;">
                    <p>Error loading quizzes. Please try again.</p>
                </div>
            `;
        }
    }
};

// ============================================
// 🎯 TAKE QUIZ FUNCTIONS
// ============================================

// Store current quiz data globally
let currentQuiz = null;
let userAnswers = [];

/**
 * Start a quiz (redirects to quiz-taking interface or opens modal)
 * @param {string} quizId - Quiz document ID
 */
window.startQuiz = async (quizId) => {
    try {
        // Fetch quiz data
        const quizDoc = await getDoc(doc(db, "quizzes", quizId));
        
        if (!quizDoc.exists()) {
            alert("Quiz not found!");
            return;
        }
        
        currentQuiz = { id: quizDoc.id, ...quizDoc.data() };
        userAnswers = new Array(currentQuiz.questions.length).fill(null);
        
        // Create quiz modal/overlay
        createQuizInterface(currentQuiz);
        
    } catch (error) {
        console.error("Error starting quiz:", error);
        alert("Error loading quiz. Please try again.");
    }
};

/**
 * Create the quiz-taking interface (modal overlay)
 * @param {Object} quiz - Quiz data
 */
const createQuizInterface = (quiz) => {
    // Remove existing modal if any
    const existingModal = document.getElementById('quiz-modal');
    if (existingModal) existingModal.remove();
    
    const modal = document.createElement('div');
    modal.id = 'quiz-modal';
    modal.style.cssText = `
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(0,0,0,0.8); z-index: 1000;
        display: flex; justify-content: center; align-items: center;
        padding: 2rem;
    `;
    
    modal.innerHTML = `
        <div style="
            background: white; border-radius: 20px; width: 100%; max-width: 700px;
            max-height: 90vh; overflow-y: auto; position: relative;
        ">
            <div style="
                position: sticky; top: 0; background: linear-gradient(135deg, #3B82F6, #8B5CF6);
                padding: 1.5rem 2rem; color: white; border-radius: 20px 20px 0 0;
            ">
                <button onclick="closeQuizModal()" style="
                    position: absolute; top: 1rem; right: 1rem; background: rgba(255,255,255,0.2);
                    border: none; color: white; width: 32px; height: 32px; border-radius: 50%;
                    cursor: pointer; font-size: 1.2rem;
                ">✕</button>
                <h2 style="font-size: 1.5rem; font-weight: 700; margin-bottom: 0.5rem;">${quiz.title}</h2>
                <p style="opacity: 0.9; font-size: 0.9rem;">${quiz.questions.length} Questions • ${quiz.difficulty || 'Medium'}</p>
            </div>
            
            <div id="quiz-questions" style="padding: 2rem;">
                ${quiz.questions.map((q, qIndex) => `
                    <div class="quiz-question" style="margin-bottom: 2rem; padding-bottom: 2rem; border-bottom: 1px solid #E2E8F0;">
                        <h3 style="font-size: 1.1rem; font-weight: 600; margin-bottom: 1rem; color: #1E293B;">
                            <span style="color: #8B5CF6;">${qIndex + 1}.</span> ${q.text || q.question}
                        </h3>
                        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
                            ${(q.options || []).map((opt, oIndex) => `
                                <label style="
                                    display: flex; align-items: center; gap: 12px;
                                    padding: 12px 16px; border: 2px solid #E2E8F0; border-radius: 12px;
                                    cursor: pointer; transition: all 0.2s;
                                " onmouseover="this.style.borderColor='#8B5CF6'" onmouseout="this.style.borderColor=this.querySelector('input').checked ? '#8B5CF6' : '#E2E8F0'">
                                    <input type="radio" name="q-${qIndex}" value="${oIndex}" 
                                        onchange="selectAnswer(${qIndex}, ${oIndex})"
                                        style="width: 18px; height: 18px; accent-color: #8B5CF6;">
                                    <span style="font-size: 0.95rem; color: #374151;">${opt}</span>
                                </label>
                            `).join('')}
                        </div>
                    </div>
                `).join('')}
            </div>
            
            <div style="
                position: sticky; bottom: 0; background: white;
                padding: 1.5rem 2rem; border-top: 1px solid #E2E8F0;
                display: flex; justify-content: space-between; align-items: center;
                border-radius: 0 0 20px 20px;
            ">
                <span id="answer-count" style="color: #64748B; font-size: 0.9rem;">0 of ${quiz.questions.length} answered</span>
                <button onclick="submitQuiz()" style="
                    background: #10B981; color: white; border: none;
                    padding: 12px 32px; border-radius: 10px; font-weight: 700;
                    cursor: pointer; font-size: 1rem;
                ">Submit Quiz ✓</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
};

/**
 * Handle answer selection
 * @param {number} questionIndex - Question index
 * @param {number} optionIndex - Selected option index
 */
window.selectAnswer = (questionIndex, optionIndex) => {
    userAnswers[questionIndex] = optionIndex;
    
    // Update answer count
    const answered = userAnswers.filter(a => a !== null).length;
    const countEl = document.getElementById('answer-count');
    if (countEl) {
        countEl.textContent = `${answered} of ${currentQuiz.questions.length} answered`;
    }
    
    // Visual feedback for selected option
    const labels = document.querySelectorAll(`input[name="q-${questionIndex}"]`);
    labels.forEach((input, idx) => {
        const label = input.closest('label');
        if (idx === optionIndex) {
            label.style.borderColor = '#8B5CF6';
            label.style.background = '#F3E8FF';
        } else {
            label.style.borderColor = '#E2E8F0';
            label.style.background = 'white';
        }
    });
};

/**
 * Close quiz modal
 */
window.closeQuizModal = () => {
    const modal = document.getElementById('quiz-modal');
    if (modal) {
        modal.remove();
        document.body.style.overflow = 'auto';
    }
    currentQuiz = null;
    userAnswers = [];
};

/**
 * Submit quiz and calculate score
 */
window.submitQuiz = async () => {
    if (!currentQuiz) return;
    
    // Check if all questions are answered
    const unanswered = userAnswers.filter(a => a === null).length;
    if (unanswered > 0) {
        if (!confirm(`You have ${unanswered} unanswered questions. Submit anyway?`)) {
            return;
        }
    }
    
    try {
        // Calculate score
        let correctCount = 0;
        currentQuiz.questions.forEach((q, index) => {
            const correctIndex = q.correctIndex ?? q.correctAnswerIndex;
            if (userAnswers[index] === correctIndex) {
                correctCount++;
            }
        });
        
        const totalQuestions = currentQuiz.questions.length;
        const score = Math.round((correctCount / totalQuestions) * 100);
        const pointsEarned = correctCount * 10; // 10 points per correct answer
        
        // Get current user
        const user = auth.currentUser;
        if (!user) {
            alert("Session expired. Please login again.");
            window.location.href = 'login.html';
            return;
        }
        
        // Save submission to Firestore
        const submissionData = {
            studentId: user.uid,
            quizId: currentQuiz.id,
            score: score,
            correctAnswers: correctCount,
            wrongAnswers: totalQuestions - correctCount,
            answers: userAnswers,
            submittedAt: Timestamp.now()
        };
        
        await addDoc(collection(db, "submissions"), submissionData);
        
        // Update user stats
        const userRef = doc(db, "users", user.uid);
        const userDoc = await getDoc(userRef);
        const userData = userDoc.data();
        
        const oldQuizzesTaken = userData.stats?.quizzesTaken || 0;
        const oldAvgScore = userData.stats?.avgScore || 0;
        const oldPoints = userData.stats?.points || 0;
        
        const newQuizzesTaken = oldQuizzesTaken + 1;
        const newAvgScore = Math.round(((oldAvgScore * oldQuizzesTaken) + score) / newQuizzesTaken);
        const newPoints = oldPoints + pointsEarned;
        
        await updateDoc(userRef, {
            'stats.quizzesTaken': newQuizzesTaken,
            'stats.avgScore': newAvgScore,
            'stats.points': newPoints
        });
        
        // Show results
        showQuizResults(score, correctCount, totalQuestions, pointsEarned);
        
    } catch (error) {
        console.error("Error submitting quiz:", error);
        alert("Error submitting quiz. Please try again.");
    }
};

/**
 * Show quiz results after submission
 */
const showQuizResults = (score, correct, total, points) => {
    const modal = document.getElementById('quiz-modal');
    if (!modal) return;
    
    const emoji = score >= 80 ? '🎉' : score >= 60 ? '👍' : score >= 40 ? '💪' : '📚';
    const message = score >= 80 ? 'Excellent Work!' : score >= 60 ? 'Good Job!' : score >= 40 ? 'Keep Practicing!' : 'Study More!';
    
    modal.innerHTML = `
        <div style="
            background: white; border-radius: 20px; padding: 3rem;
            text-align: center; max-width: 500px;
        ">
            <div style="font-size: 4rem; margin-bottom: 1rem;">${emoji}</div>
            <h2 style="font-size: 1.8rem; font-weight: 800; color: #1E293B; margin-bottom: 0.5rem;">${message}</h2>
            <p style="color: #64748B; margin-bottom: 2rem;">You completed the quiz!</p>
            
            <div style="
                background: linear-gradient(135deg, #8B5CF6, #EC4899);
                color: white; padding: 2rem; border-radius: 16px; margin-bottom: 2rem;
            ">
                <div style="font-size: 3rem; font-weight: 800;">${score}%</div>
                <div style="opacity: 0.9;">Your Score</div>
            </div>
            
            <div style="display: flex; justify-content: center; gap: 2rem; margin-bottom: 2rem;">
                <div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #10B981;">✓ ${correct}</div>
                    <div style="color: #64748B; font-size: 0.85rem;">Correct</div>
                </div>
                <div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #EF4444;">✕ ${total - correct}</div>
                    <div style="color: #64748B; font-size: 0.85rem;">Wrong</div>
                </div>
                <div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #F59E0B;">+${points}</div>
                    <div style="color: #64748B; font-size: 0.85rem;">Points</div>
                </div>
            </div>
            
            <div style="display: flex; gap: 1rem; justify-content: center;">
                <button onclick="closeQuizModal(); window.location.reload();" style="
                    background: #F1F5F9; color: #1E293B; border: none;
                    padding: 12px 24px; border-radius: 10px; font-weight: 600; cursor: pointer;
                ">Back to Quizzes</button>
                <button onclick="window.location.href='leadersboard.html'" style="
                    background: #3B82F6; color: white; border: none;
                    padding: 12px 24px; border-radius: 10px; font-weight: 600; cursor: pointer;
                ">View Leaderboard</button>
            </div>
        </div>
    `;
};

// ============================================
// 🔧 UTILITY FUNCTIONS
// ============================================

/**
 * Setup logout button functionality
 */
const setupLogoutButton = () => {
    // Find settings nav item and add logout functionality
    const settingsItems = document.querySelectorAll('.nav-item');
    settingsItems.forEach(item => {
        if (item.textContent.includes('Settings')) {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                if (confirm('Do you want to log out?')) {
                    logoutUser();
                }
            });
        }
    });
};

console.log("📚 Student module loaded successfully!");
