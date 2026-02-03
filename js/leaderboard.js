/**
 * ========================================
 * LEADERBOARD MODULE - leaderboard.js
 * ========================================
 * 
 * Handles the global leaderboard functionality for QuizVerse:
 * - Fetch top students ordered by points
 * - Render podium (Top 3)
 * - Render rankings table (Rest)
 * - Time period filtering (Daily/Weekly/Monthly/All Time)
 * - Search functionality
 * 
 * Firebase v9+ Modular SDK
 */

import { 
    db, 
    auth,
    doc, 
    getDoc, 
    getDocs, 
    collection, 
    query, 
    where, 
    orderBy, 
    limit,
    Timestamp
} from './firebase-config.js';

import { checkAuth, logoutUser } from './auth.js';

// ============================================
// 🏆 LEADERBOARD INITIALIZATION
// ============================================

/**
 * Initialize the leaderboard page
 * Fetches top students and renders the UI
 */
export const initLeaderboardPage = async () => {
    try {
        // Check auth (allow both students and faculty to view)
        const userData = await checkAuth(null); // null = any authenticated user
        
        // Load leaderboard data
        await loadLeaderboard();
        
        // Setup tab switching
        setupTimeTabs();
        
        // Setup search
        setupSearch();
        
        // Highlight current user if student
        highlightCurrentUser(userData);
        
        // Update header stats
        await updateHeaderStats();
        
        // Setup logout in settings
        setupLogout();
        
        console.log("✅ Leaderboard page initialized");
        
        return userData;
        
    } catch (error) {
        console.error("❌ Leaderboard initialization error:", error);
    }
};

/**
 * Load and render the leaderboard
 * @param {string} timeFilter - Time filter ('daily', 'weekly', 'monthly', 'alltime')
 */
const loadLeaderboard = async (timeFilter = 'alltime') => {
    try {
        // Query students ordered by points
        const usersRef = collection(db, "users");
        const q = query(
            usersRef,
            where("role", "==", "student"),
            orderBy("stats.points", "desc"),
            limit(50) // Get top 50 for now
        );
        
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
            renderEmptyState();
            return;
        }
        
        const students = [];
        querySnapshot.forEach(doc => {
            students.push({ uid: doc.id, ...doc.data() });
        });
        
        // Render podium (Top 3)
        renderPodium(students.slice(0, 3));
        
        // Render table (positions 4+)
        renderRankingsTable(students.slice(3, 10));
        
        // Store for search
        window.leaderboardData = students;
        
    } catch (error) {
        console.error("Error loading leaderboard:", error);
        renderErrorState();
    }
};

/**
 * Render the top 3 podium cards
 * @param {Array} topThree - Array of top 3 users
 */
const renderPodium = (topThree) => {
    const podiumContainer = document.querySelector('.podium-container');
    if (!podiumContainer || topThree.length === 0) return;
    
    // Reorder for display: 2nd, 1st, 3rd
    const displayOrder = [
        topThree[1] || null, // 2nd place (left)
        topThree[0] || null, // 1st place (center)
        topThree[2] || null  // 3rd place (right)
    ];
    
    const rankClasses = ['rank-2', 'rank-1', 'rank-3'];
    const badgeClasses = ['r2-badge', 'r1-badge', 'r3-badge'];
    const scoreClasses = ['r2-score', 'r1-score', 'r3-score'];
    const rankNums = [2, 1, 3];
    
    podiumContainer.innerHTML = displayOrder.map((user, index) => {
        if (!user) return '';
        
        const initials = user.name
            .split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
        
        const bgColors = ['#94A3B8', '#F59E0B', '#F97316']; // Silver, Gold, Bronze
        const stats = user.stats || { points: 0, quizzesTaken: 0, avgScore: 0 };
        
        return `
            <div class="podium-card ${rankClasses[index]}">
                <div class="p-avatar-container">
                    <div class="p-avatar" style="background: ${bgColors[index]}; display: grid; place-items: center; font-weight: 700; color: white; font-size: 1.2rem;">
                        ${initials}
                    </div>
                    <div class="p-badge ${badgeClasses[index]}">${rankNums[index]}</div>
                </div>
                <div class="p-name">${user.name}</div>
                <div class="p-score ${scoreClasses[index]}">${(stats.points || 0).toLocaleString()}</div>
                <div class="p-stats">
                    <div class="p-stat-item">
                        <span class="p-val">${stats.avgScore || 0}%</span>
                        Accuracy
                    </div>
                    <div class="p-stat-item">
                        <span class="p-val">${stats.quizzesTaken || 0}</span>
                        Quizzes
                    </div>
                </div>
            </div>
        `;
    }).join('');
};

/**
 * Render the rankings table (positions 4+)
 * @param {Array} students - Array of students for table
 */
const renderRankingsTable = (students) => {
    const tableBody = document.querySelector('.rank-table tbody') || 
                      document.querySelector('.rank-table');
    if (!tableBody) return;
    
    // Find or create tbody
    let tbody = tableBody.tagName === 'TBODY' ? tableBody : tableBody.querySelector('tbody');
    if (!tbody) {
        tbody = document.createElement('tbody');
        tableBody.appendChild(tbody);
    }
    
    if (students.length === 0) {
        tbody.innerHTML = `
            <tr><td colspan="5" style="text-align: center; padding: 2rem; color: #64748B;">
                No additional rankings to display
            </td></tr>
        `;
        return;
    }
    
    tbody.innerHTML = students.map((user, index) => {
        const rank = index + 4; // Start from 4
        const stats = user.stats || { points: 0, avgScore: 0 };
        
        const initials = user.name
            .split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
        
        const accuracy = stats.avgScore || 0;
        const isOnline = Math.random() > 0.5; // Simulated online status
        
        // Check if this is the current user
        const currentUser = auth.currentUser;
        const isCurrentUser = currentUser && user.uid === currentUser.uid;
        
        return `
            <tr class="rank-row ${isCurrentUser ? 'user-row' : ''}">
                <td class="rank-num">${rank}</td>
                <td>
                    <div class="player-cell">
                        <div class="table-avatar" style="background: ${getAvatarColor(rank)}; color: white;">
                            ${initials}
                            <div class="status-indicator ${isOnline ? 'status-online' : 'status-idle'}"></div>
                        </div>
                        <span style="font-weight: 600;">${user.name}${isCurrentUser ? ' (You)' : ''}</span>
                    </div>
                </td>
                <td><span class="score-val">${(stats.points || 0).toLocaleString()}</span></td>
                <td>
                    <div class="acc-bar-bg">
                        <div class="acc-bar-fill" style="width: ${accuracy}%;"></div>
                    </div>
                    ${accuracy}%
                </td>
                <td>
                    <span class="${getTrendClass(accuracy)}">
                        ${accuracy >= 70 ? '↑ Rising' : accuracy >= 50 ? '→ Steady' : '↓ Improving'}
                    </span>
                </td>
            </tr>
        `;
    }).join('');
};

/**
 * Render empty state when no data
 */
const renderEmptyState = () => {
    const podiumContainer = document.querySelector('.podium-container');
    if (podiumContainer) {
        podiumContainer.innerHTML = `
            <div style="text-align: center; padding: 3rem; color: #64748B; grid-column: 1/-1;">
                <p style="font-size: 3rem; margin-bottom: 1rem;">🏆</p>
                <p style="font-size: 1.2rem; font-weight: 600;">No rankings yet!</p>
                <p>Be the first to take a quiz and claim the top spot!</p>
            </div>
        `;
    }
};

/**
 * Render error state
 */
const renderErrorState = () => {
    const podiumContainer = document.querySelector('.podium-container');
    if (podiumContainer) {
        podiumContainer.innerHTML = `
            <div style="text-align: center; padding: 3rem; color: #EF4444; grid-column: 1/-1;">
                <p style="font-size: 2rem; margin-bottom: 1rem;">⚠️</p>
                <p>Error loading leaderboard. Please try again.</p>
            </div>
        `;
    }
};

// ============================================
// 🔍 SEARCH FUNCTIONALITY
// ============================================

/**
 * Setup search functionality
 */
const setupSearch = () => {
    const searchInput = document.querySelector('.search-box input');
    if (!searchInput) return;
    
    searchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase().trim();
        filterLeaderboard(searchTerm);
    });
};

/**
 * Filter leaderboard by search term
 * @param {string} term - Search term
 */
const filterLeaderboard = (term) => {
    if (!window.leaderboardData) return;
    
    if (!term) {
        // Reset to original
        renderPodium(window.leaderboardData.slice(0, 3));
        renderRankingsTable(window.leaderboardData.slice(3, 10));
        return;
    }
    
    const filtered = window.leaderboardData.filter(user => 
        user.name.toLowerCase().includes(term) ||
        user.email?.toLowerCase().includes(term)
    );
    
    // Re-render with filtered data
    renderPodium(filtered.slice(0, 3));
    renderRankingsTable(filtered.slice(3, 10));
};

// ============================================
// 📅 TIME PERIOD TABS
// ============================================

/**
 * Setup time period tab switching
 */
const setupTimeTabs = () => {
    const tabs = document.querySelectorAll('.tab-btn');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Update active state
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            // Get time period
            const period = tab.textContent.toLowerCase().replace(' ', '');
            
            // For now, all periods show same data
            // In a real app, you'd filter by submission date
            console.log(`Switching to ${period} leaderboard`);
            
            // Could implement time-based filtering here
            // For example, filter submissions by date range
        });
    });
};

// ============================================
// 📊 HEADER STATS
// ============================================

/**
 * Update header statistics
 */
const updateHeaderStats = async () => {
    try {
        // Count active students
        const usersRef = collection(db, "users");
        const studentsQuery = query(usersRef, where("role", "==", "student"));
        const studentsSnap = await getDocs(studentsQuery);
        
        // Count total submissions
        const submissionsRef = collection(db, "submissions");
        const submissionsSnap = await getDocs(submissionsRef);
        
        // Update stat pills
        const statPills = document.querySelectorAll('.stat-pill');
        statPills.forEach(pill => {
            const text = pill.textContent.toLowerCase();
            const valSpan = pill.querySelector('.stat-val');
            
            if (valSpan) {
                if (text.includes('player') || text.includes('active')) {
                    valSpan.textContent = studentsSnap.size.toLocaleString();
                } else if (text.includes('quiz') || text.includes('taken')) {
                    valSpan.textContent = submissionsSnap.size.toLocaleString();
                }
            }
        });
        
    } catch (error) {
        console.error("Error updating header stats:", error);
    }
};

// ============================================
// 👤 CURRENT USER HIGHLIGHTING
// ============================================

/**
 * Highlight current user in the leaderboard
 * @param {Object} userData - Current user data
 */
const highlightCurrentUser = (userData) => {
    // This is handled in renderRankingsTable by checking auth.currentUser
    console.log("Current user:", userData.name);
};

// ============================================
// 🔧 UTILITY FUNCTIONS
// ============================================

/**
 * Get avatar background color based on rank
 * @param {number} rank - User rank
 * @returns {string} Color code
 */
const getAvatarColor = (rank) => {
    const colors = ['#3B82F6', '#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#EF4444'];
    return colors[(rank - 1) % colors.length];
};

/**
 * Get trend CSS class based on accuracy
 * @param {number} accuracy - User accuracy percentage
 * @returns {string} CSS class name
 */
const getTrendClass = (accuracy) => {
    if (accuracy >= 70) return 'trend-up';
    if (accuracy >= 50) return '';
    return 'trend-down';
};

/**
 * Setup logout functionality
 */
const setupLogout = () => {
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
};

// ============================================
// 🚀 CTA BUTTON
// ============================================

// Setup CTA button if present
document.addEventListener('DOMContentLoaded', () => {
    const ctaBtn = document.querySelector('.cta-btn');
    if (ctaBtn) {
        ctaBtn.addEventListener('click', () => {
            window.location.href = 'quizes.html';
        });
    }
});

console.log("🏆 Leaderboard module loaded successfully!");
