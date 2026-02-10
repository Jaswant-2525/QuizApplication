/**
 * ========================================
 * HELPERS - Utility Functions
 * ========================================
 */

/**
 * Generate unique quiz code
 */
function generateQuizCode() {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return code;
}

/**
 * Shuffle array (Fisher-Yates algorithm)
 */
function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

/**
 * Calculate reading time
 */
function calculateReadingTime(text) {
    const wordsPerMinute = 200;
    const wordCount = text.split(/\s+/).length;
    return Math.ceil(wordCount / wordsPerMinute);
}

/**
 * Format timestamp
 */
function formatTimestamp(timestamp) {
    const date = timestamp.toDate();
    return date.toISOString();
}

/**
 * Convert to Firestore timestamp
 */
function toFirestoreTimestamp(date) {
    const admin = require('firebase-admin');
    return admin.firestore.Timestamp.fromDate(new Date(date));
}

/**
 * Generate random ID
 */
function generateRandomId(length = 10) {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let id = '';
    for (let i = 0; i < length; i++) {
        id += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return id;
}

/**
 * Parse duration string (e.g., "30m", "1h", "45s")
 */
function parseDuration(durationString) {
    const matches = durationString.match(/(\d+)([smh])/);
    if (!matches) return 0;
    
    const value = parseInt(matches[1]);
    const unit = matches[2];
    
    switch (unit) {
        case 's': return value;
        case 'm': return value * 60;
        case 'h': return value * 60 * 60;
        default: return 0;
    }
}

/**
 * Format duration to human readable
 */
function formatDuration(seconds) {
    if (seconds < 60) return `${seconds} seconds`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes`;
    return `${Math.floor(seconds / 3600)} hours ${Math.floor((seconds % 3600) / 60)} minutes`;
}

/**
 * Calculate percentage
 */
function calculatePercentage(obtained, total) {
    if (total === 0) return 0;
    return (obtained / total) * 100;
}

/**
 * Batch array into chunks
 */
function batchArray(array, batchSize) {
    const batches = [];
    for (let i = 0; i < array.length; i += batchSize) {
        batches.push(array.slice(i, i + batchSize));
    }
    return batches;
}

/**
 * Deep clone object
 */
function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

/**
 * Remove duplicates from array
 */
function removeDuplicates(array) {
    return [...new Set(array)];
}

/**
 * Sleep/delay function
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = {
    generateQuizCode,
    shuffleArray,
    calculateReadingTime,
    formatTimestamp,
    toFirestoreTimestamp,
    generateRandomId,
    parseDuration,
    formatDuration,
    calculatePercentage,
    batchArray,
    deepClone,
    removeDuplicates,
    sleep
};
