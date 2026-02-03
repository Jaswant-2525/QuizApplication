/**
 * ========================================
 * FACULTY MODULE - faculty.js
 * ========================================
 * 
 * Handles all faculty-specific functionality for QuizVerse:
 * - Faculty Dashboard (stats, recent activity)
 * - Create Quiz (form handling, Firestore integration)
 * - Manage Quizzes (view, edit, delete)
 * - View Submissions (student performance on their quizzes)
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
    deleteDoc,
    collection, 
    query, 
    where, 
    orderBy, 
    limit,
    Timestamp,
    serverTimestamp,
    toFirestoreTimestamp,
    formatTimestamp
} from './firebase-config.js';

import { checkAuth, logoutUser } from './auth.js';

// ============================================
// 📊 FACULTY DASHBOARD FUNCTIONS
// ============================================

/**
 * Initialize the faculty dashboard
 * Fetches faculty data and updates UI with real statistics
 */
export const initFacultyDashboard = async () => {
    try {
        // Check auth and ensure user is faculty
        const userData = await checkAuth('faculty');
        
        // Update welcome message
        updateWelcomeMessage(userData);
        
        // Update profile picture
        updateProfilePic(userData);
        
        // Load and display stats
        await loadFacultyStats(userData.uid);
        
        // Load recent submissions (activity)
        await loadRecentActivity(userData.uid);
        
        // Load upcoming quizzes
        await loadUpcomingQuizzes(userData.uid);
        
        // Load student performance table
        await loadStudentPerformance(userData.uid);
        
        // Setup navigation and logout
        setupFacultyNavigation();
        
        console.log("✅ Faculty dashboard initialized");
        
        return userData;
        
    } catch (error) {
        console.error("❌ Faculty dashboard initialization error:", error);
    }
};

/**
 * Update welcome message with faculty name
 * @param {Object} userData - User profile data
 */
const updateWelcomeMessage = (userData) => {
    const welcomeText = document.querySelector('.welcome-text h1');
    if (welcomeText) {
        const firstName = userData.name.split(' ')[0];
        welcomeText.textContent = `Welcome, Prof. ${firstName}! 👋`;
    }
    
    const welcomeSubtext = document.querySelector('.welcome-text p');
    if (welcomeSubtext) {
        welcomeSubtext.textContent = "Here's your teaching dashboard overview";
    }
};

/**
 * Update profile picture with initials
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
 * Load and display faculty statistics
 * @param {string} uid - Faculty user ID
 */
const loadFacultyStats = async (uid) => {
    try {
        // Count quizzes created by this faculty
        const quizzesRef = collection(db, "quizzes");
        const quizzesQuery = query(quizzesRef, where("createdBy", "==", uid));
        const quizzesSnap = await getDocs(quizzesQuery);
        
        const totalQuizzes = quizzesSnap.size;
        const quizIds = quizzesSnap.docs.map(d => d.id);
        
        // Count total submissions for faculty's quizzes
        let totalSubmissions = 0;
        let totalScore = 0;
        
        if (quizIds.length > 0) {
            const submissionsRef = collection(db, "submissions");
            
            // Note: Firestore 'in' query is limited to 10 items
            // For larger datasets, this would need pagination
            const chunks = [];
            for (let i = 0; i < quizIds.length; i += 10) {
                chunks.push(quizIds.slice(i, i + 10));
            }
            
            for (const chunk of chunks) {
                const subQuery = query(submissionsRef, where("quizId", "in", chunk));
                const subSnap = await getDocs(subQuery);
                totalSubmissions += subSnap.size;
                subSnap.forEach(doc => {
                    totalScore += doc.data().score || 0;
                });
            }
        }
        
        const avgScore = totalSubmissions > 0 ? Math.round(totalScore / totalSubmissions) : 0;
        
        // Count unique students
        const uniqueStudents = new Set();
        if (quizIds.length > 0) {
            const submissionsRef = collection(db, "submissions");
            for (const chunk of [quizIds.slice(0, 10)]) {
                const subQuery = query(submissionsRef, where("quizId", "in", chunk));
                const subSnap = await getDocs(subQuery);
                subSnap.forEach(doc => {
                    uniqueStudents.add(doc.data().studentId);
                });
            }
        }
        
        // Update stat cards
        const statValues = document.querySelectorAll('.stat-value');
        const statLabels = document.querySelectorAll('.stat-label');
        
        statLabels.forEach((label, index) => {
            const labelText = label.textContent.toLowerCase();
            const valueEl = statValues[index];
            
            if (!valueEl) return;
            
            if (labelText.includes('quizzes') || labelText.includes('created')) {
                valueEl.textContent = totalQuizzes;
                label.textContent = 'Quizzes Created';
            } else if (labelText.includes('submissions') || labelText.includes('attempts')) {
                valueEl.textContent = totalSubmissions;
                label.textContent = 'Total Submissions';
            } else if (labelText.includes('average') || labelText.includes('score')) {
                valueEl.textContent = `${avgScore}%`;
                label.textContent = 'Average Score';
            } else if (labelText.includes('students') || labelText.includes('active')) {
                valueEl.textContent = uniqueStudents.size;
                label.textContent = 'Active Students';
            }
        });
        
    } catch (error) {
        console.error("Error loading faculty stats:", error);
    }
};

/**
 * Load recent activity (submissions to faculty's quizzes)
 * @param {string} uid - Faculty user ID
 */
const loadRecentActivity = async (uid) => {
    try {
        // First get all quiz IDs created by this faculty
        const quizzesRef = collection(db, "quizzes");
        const quizzesQuery = query(quizzesRef, where("createdBy", "==", uid));
        const quizzesSnap = await getDocs(quizzesQuery);
        
        if (quizzesSnap.empty) return;
        
        const quizMap = {};
        quizzesSnap.forEach(doc => {
            quizMap[doc.id] = doc.data().title;
        });
        
        const quizIds = Object.keys(quizMap);
        
        // Get recent submissions for these quizzes
        const submissionsRef = collection(db, "submissions");
        const subQuery = query(
            submissionsRef,
            where("quizId", "in", quizIds.slice(0, 10)),
            orderBy("submittedAt", "desc"),
            limit(5)
        );
        
        const subSnap = await getDocs(subQuery);
        
        // Update the upcoming/schedule card with recent activity
        const scheduleList = document.querySelector('.quiz-schedule-list');
        if (scheduleList && subSnap.size > 0) {
            let html = '';
            
            for (const docSnap of subSnap.docs) {
                const sub = docSnap.data();
                const date = sub.submittedAt?.toDate ? sub.submittedAt.toDate() : new Date();
                
                // Get student name
                const studentDoc = await getDoc(doc(db, "users", sub.studentId));
                const studentName = studentDoc.exists() ? studentDoc.data().name : 'Unknown Student';
                
                html += `
                    <div class="schedule-item">
                        <div class="date-box">
                            <div class="d-month">${date.toLocaleDateString('en-US', { month: 'short' })}</div>
                            <div class="d-day">${date.getDate()}</div>
                        </div>
                        <div class="schedule-info">
                            <h4>${studentName}</h4>
                            <p>Submitted: ${quizMap[sub.quizId] || 'Quiz'}</p>
                            <span class="status-badge" style="background: ${sub.score >= 70 ? '#DCFCE7' : '#FEE2E2'}; color: ${sub.score >= 70 ? '#166534' : '#991B1B'};">
                                Score: ${sub.score}%
                            </span>
                        </div>
                    </div>
                `;
            }
            
            scheduleList.innerHTML = html;
            
            // Update section title
            const sectionTitle = scheduleList.closest('.upcoming-card')?.querySelector('.section-title');
            if (sectionTitle) {
                sectionTitle.textContent = 'Recent Activity';
            }
        }
        
    } catch (error) {
        console.error("Error loading recent activity:", error);
    }
};

/**
 * Load upcoming quizzes (future start dates)
 * @param {string} uid - Faculty user ID
 */
const loadUpcomingQuizzes = async (uid) => {
    try {
        const quizzesRef = collection(db, "quizzes");
        const quizzesQuery = query(
            quizzesRef,
            where("createdBy", "==", uid),
            orderBy("timing.start", "desc"),
            limit(5)
        );
        
        const quizzesSnap = await getDocs(quizzesQuery);
        
        // This could populate a different section if needed
        console.log(`Loaded ${quizzesSnap.size} quizzes for upcoming section`);
        
    } catch (error) {
        console.error("Error loading upcoming quizzes:", error);
    }
};

/**
 * Load student performance table
 * @param {string} uid - Faculty user ID
 */
const loadStudentPerformance = async (uid) => {
    try {
        const tableBody = document.querySelector('.data-table tbody') || document.querySelector('.data-table');
        if (!tableBody) return;
        
        // Get quiz IDs
        const quizzesRef = collection(db, "quizzes");
        const quizzesQuery = query(quizzesRef, where("createdBy", "==", uid));
        const quizzesSnap = await getDocs(quizzesQuery);
        
        if (quizzesSnap.empty) {
            tableBody.innerHTML = `
                <tr><td colspan="6" style="text-align: center; padding: 2rem; color: #64748B;">
                    No quizzes created yet. Create your first quiz!
                </td></tr>
            `;
            return;
        }
        
        const quizMap = {};
        quizzesSnap.forEach(d => {
            quizMap[d.id] = d.data();
        });
        
        const quizIds = Object.keys(quizMap);
        
        // Get submissions
        const submissionsRef = collection(db, "submissions");
        const subQuery = query(
            submissionsRef,
            where("quizId", "in", quizIds.slice(0, 10)),
            orderBy("submittedAt", "desc"),
            limit(10)
        );
        
        const subSnap = await getDocs(subQuery);
        
        if (subSnap.empty) {
            tableBody.innerHTML = `
                <tr class="data-row"><td colspan="6" style="text-align: center; padding: 2rem; color: #64748B;">
                    No submissions yet. Students will appear here once they take your quizzes.
                </td></tr>
            `;
            return;
        }
        
        let html = '';
        
        for (const docSnap of subSnap.docs) {
            const sub = docSnap.data();
            const quiz = quizMap[sub.quizId] || {};
            
            // Get student info
            const studentDoc = await getDoc(doc(db, "users", sub.studentId));
            const student = studentDoc.exists() ? studentDoc.data() : { name: 'Unknown', email: 'N/A' };
            
            const initials = student.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
            const accuracy = sub.score || 0;
            
            html += `
                <tr class="data-row">
                    <td>
                        <div class="student-cell">
                            <div class="s-avatar">${initials}</div>
                            <div>
                                <div style="font-weight: 600; font-size: 0.9rem;">${student.name}</div>
                                <div style="font-size: 0.8rem; color: #64748B;">${student.email}</div>
                            </div>
                        </div>
                    </td>
                    <td style="font-size: 0.9rem;">${quiz.title || 'Quiz'}</td>
                    <td><span class="score-val">${sub.score}%</span></td>
                    <td>
                        <div class="acc-bar-bg">
                            <div class="acc-bar-fill" style="width: ${accuracy}%; background: ${getScoreColor(accuracy)};"></div>
                        </div>
                        ${accuracy}%
                    </td>
                    <td style="font-size: 0.85rem; color: #64748B;">${formatTimestamp(sub.submittedAt)}</td>
                    <td>
                        <span class="${sub.score >= 60 ? 'trend-up' : 'trend-down'}">
                            ${sub.score >= 60 ? '↑ Pass' : '↓ Fail'}
                        </span>
                    </td>
                </tr>
            `;
        }
        
        // Find or create tbody
        let tbody = tableBody.querySelector('tbody');
        if (!tbody) {
            tbody = document.createElement('tbody');
            tableBody.appendChild(tbody);
        }
        tbody.innerHTML = html;
        
    } catch (error) {
        console.error("Error loading student performance:", error);
    }
};

/**
 * Get color based on score
 */
const getScoreColor = (score) => {
    if (score >= 80) return '#10B981';
    if (score >= 60) return '#3B82F6';
    if (score >= 40) return '#F59E0B';
    return '#EF4444';
};

// ============================================
// 📝 CREATE QUIZ FUNCTIONS
// ============================================

/**
 * Initialize the Create Quiz page
 * Sets up form handling and Firebase integration
 */
export const initCreateQuizPage = async () => {
    try {
        // Check auth and ensure user is faculty
        const userData = await checkAuth('faculty');
        
        console.log("✅ Create Quiz page initialized for:", userData.name);
        
        // Override the existing publishQuiz function
        window.publishQuiz = () => publishQuizToFirestore(userData.uid);
        
        return userData;
        
    } catch (error) {
        console.error("❌ Create Quiz page initialization error:", error);
    }
};

/**
 * Publish quiz to Firestore
 * This replaces the static publishQuiz function in create_quiz.html
 * @param {string} facultyUid - Faculty user ID
 */
const publishQuizToFirestore = async (facultyUid) => {
    try {
        const title = document.getElementById('quizTitle').value.trim();
        const description = document.getElementById('quizDesc').value.trim();
        const startTime = document.getElementById('startTime').value;
        const endTime = document.getElementById('endTime').value;
        
        // Get selected difficulty
        const activeDiffBtn = document.querySelector('.diff-btn.active');
        const difficulty = activeDiffBtn ? activeDiffBtn.dataset.level : 'Medium';
        
        // Validation
        if (!title) {
            alert("Please enter a quiz title.");
            return;
        }
        
        if (!startTime || !endTime) {
            alert("Please set both start and end times.");
            return;
        }
        
        if (new Date(endTime) <= new Date(startTime)) {
            alert("End time must be after start time.");
            return;
        }
        
        // Harvest questions
        const questions = [];
        const cards = document.querySelectorAll('.q-card');
        
        cards.forEach((card, index) => {
            const qText = card.querySelector('.q-input-text').value.trim();
            const optRows = card.querySelectorAll('.opt-row');
            const options = [];
            let correctIndex = -1;
            
            optRows.forEach((row, i) => {
                const txt = row.querySelector('.opt-text').value.trim();
                const isCorrect = row.querySelector('.radio-hidden')?.checked;
                
                if (txt) {
                    options.push(txt);
                    if (isCorrect) {
                        correctIndex = options.length - 1; // Index in filtered array
                    }
                }
            });
            
            // Only add valid questions
            if (qText && options.length >= 2) {
                if (correctIndex === -1) {
                    correctIndex = 0; // Default to first option if none selected
                }
                
                questions.push({
                    text: qText,
                    options: options,
                    correctIndex: correctIndex
                });
            }
        });
        
        if (questions.length === 0) {
            alert("Please add at least one valid question with 2+ options.");
            return;
        }
        
        // Show loading state
        const publishBtn = document.querySelector('.btn-publish');
        const originalText = publishBtn.innerHTML;
        publishBtn.innerHTML = '⏳ Publishing...';
        publishBtn.disabled = true;
        
        // Create quiz document
        const quizData = {
            title: title,
            description: description,
            difficulty: difficulty,
            createdBy: facultyUid,
            timing: {
                start: Timestamp.fromDate(new Date(startTime)),
                end: Timestamp.fromDate(new Date(endTime))
            },
            questions: questions,
            createdAt: serverTimestamp(),
            category: 'General' // Can be made dynamic later
        };
        
        const docRef = await addDoc(collection(db, "quizzes"), quizData);
        
        console.log("✅ Quiz published with ID:", docRef.id);
        
        // Success feedback
        alert(`🎉 Quiz "${title}" published successfully!\n\n${questions.length} questions included.`);
        
        // Redirect to faculty dashboard
        window.location.href = 'faculty_dashbaord.html';
        
    } catch (error) {
        console.error("❌ Error publishing quiz:", error);
        alert("Error publishing quiz: " + error.message);
        
        // Reset button
        const publishBtn = document.querySelector('.btn-publish');
        publishBtn.innerHTML = '<span>🚀</span> Publish Quiz';
        publishBtn.disabled = false;
    }
};

// ============================================
// 🔧 NAVIGATION SETUP
// ============================================

/**
 * Setup faculty navigation and actions
 */
const setupFacultyNavigation = () => {
    // Create Quiz button
    const createQuizBtn = document.querySelector('.action-card-primary');
    if (createQuizBtn) {
        createQuizBtn.addEventListener('click', () => {
            window.location.href = 'create_quiz.html';
        });
    }
    
    // Settings/Logout
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        if (item.textContent.includes('Settings')) {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                if (confirm('Do you want to log out?')) {
                    logoutUser();
                }
            });
        }
    });
    
    // Secondary action cards (if present)
    const actionCards = document.querySelectorAll('.action-card-secondary');
    actionCards.forEach(card => {
        const title = card.querySelector('.sec-title')?.textContent?.toLowerCase() || '';
        
        if (title.includes('question bank') || title.includes('view')) {
            card.addEventListener('click', () => {
                alert('Feature coming soon: Question Bank');
            });
        }
        
        if (title.includes('analytics') || title.includes('results')) {
            card.addEventListener('click', () => {
                alert('Feature coming soon: Detailed Analytics');
            });
        }
    });
};

// ============================================
// 📊 QUIZ MANAGEMENT FUNCTIONS
// ============================================

/**
 * Get all quizzes created by faculty
 * @param {string} facultyUid - Faculty user ID
 * @returns {Promise<Array>} Array of quiz objects
 */
export const getFacultyQuizzes = async (facultyUid) => {
    try {
        const quizzesRef = collection(db, "quizzes");
        const q = query(
            quizzesRef,
            where("createdBy", "==", facultyUid),
            orderBy("createdAt", "desc")
        );
        
        const querySnapshot = await getDocs(q);
        const quizzes = [];
        
        querySnapshot.forEach(doc => {
            quizzes.push({ id: doc.id, ...doc.data() });
        });
        
        return quizzes;
        
    } catch (error) {
        console.error("Error fetching faculty quizzes:", error);
        throw error;
    }
};

/**
 * Delete a quiz
 * @param {string} quizId - Quiz document ID
 */
export const deleteQuiz = async (quizId) => {
    try {
        if (!confirm("Are you sure you want to delete this quiz? This action cannot be undone.")) {
            return false;
        }
        
        await deleteDoc(doc(db, "quizzes", quizId));
        console.log("✅ Quiz deleted:", quizId);
        return true;
        
    } catch (error) {
        console.error("Error deleting quiz:", error);
        throw error;
    }
};

/**
 * Get submission statistics for a specific quiz
 * @param {string} quizId - Quiz document ID
 * @returns {Promise<Object>} Statistics object
 */
export const getQuizStats = async (quizId) => {
    try {
        const submissionsRef = collection(db, "submissions");
        const q = query(submissionsRef, where("quizId", "==", quizId));
        const querySnapshot = await getDocs(q);
        
        let totalScore = 0;
        let count = 0;
        let highScore = 0;
        let lowScore = 100;
        
        querySnapshot.forEach(doc => {
            const score = doc.data().score || 0;
            totalScore += score;
            count++;
            if (score > highScore) highScore = score;
            if (score < lowScore) lowScore = score;
        });
        
        return {
            totalSubmissions: count,
            averageScore: count > 0 ? Math.round(totalScore / count) : 0,
            highestScore: count > 0 ? highScore : 0,
            lowestScore: count > 0 ? lowScore : 0
        };
        
    } catch (error) {
        console.error("Error fetching quiz stats:", error);
        throw error;
    }
};

console.log("👨‍🏫 Faculty module loaded successfully!");
