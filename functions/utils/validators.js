/**
 * ========================================
 * VALIDATORS - Utility Functions
 * ========================================
 */

/**
 * Validate email format
 */
function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * Validate password strength
 */
function validatePassword(password) {
    // At least 8 characters, 1 uppercase, 1 lowercase, 1 number
    if (password.length < 8) return false;
    
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    
    return hasUpperCase && hasLowerCase && hasNumber;
}

/**
 * Validate user role
 */
function validateRole(role) {
    const validRoles = ['student', 'faculty', 'admin'];
    return validRoles.includes(role);
}

/**
 * Validate quiz data
 */
function validateQuizData(quizData) {
    if (!quizData.title || quizData.title.trim() === '') {
        return { valid: false, error: 'Quiz title is required' };
    }

    if (!quizData.questions || quizData.questions.length === 0) {
        return { valid: false, error: 'At least one question is required' };
    }

    // Validate each question
    for (let i = 0; i < quizData.questions.length; i++) {
        const question = quizData.questions[i];
        
        if (!question.text || question.text.trim() === '') {
            return { valid: false, error: `Question ${i + 1} text is required` };
        }

        if (!question.type) {
            return { valid: false, error: `Question ${i + 1} type is required` };
        }

        if (!validateQuestionType(question.type)) {
            return { valid: false, error: `Question ${i + 1} has invalid type` };
        }

        // Type-specific validation
        if (question.type === 'mcq' && (!question.options || question.options.length < 2)) {
            return { valid: false, error: `Question ${i + 1} must have at least 2 options` };
        }

        if (!question.correctAnswer && question.type !== 'descriptive') {
            return { valid: false, error: `Question ${i + 1} must have a correct answer` };
        }
    }

    return { valid: true };
}

/**
 * Validate question type
 */
function validateQuestionType(type) {
    const validTypes = ['mcq', 'true-false', 'fill-blank', 'multi-select', 'descriptive', 'coding', 'image-based'];
    return validTypes.includes(type);
}

/**
 * Validate date range
 */
function validateDateRange(startDate, endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return { valid: false, error: 'Invalid date format' };
    }

    if (start >= end) {
        return { valid: false, error: 'Start date must be before end date' };
    }

    return { valid: true };
}

/**
 * Sanitize HTML input
 */
function sanitizeHTML(html) {
    if (typeof html !== 'string') return '';
    
    return html
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
}

module.exports = {
    validateEmail,
    validatePassword,
    validateRole,
    validateQuizData,
    validateQuestionType,
    validateDateRange,
    sanitizeHTML
};
