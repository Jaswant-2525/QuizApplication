/**
 * ========================================
 * VALIDATION MODULE - validation.js
 * ========================================
 * 
 * Comprehensive client-side validation for:
 * - Email addresses
 * - Passwords (strength checking)
 * - Names and text inputs
 * - Form data before submission
 */

// ============================================
// 📧 EMAIL VALIDATION
// ============================================

/**
 * Validate email address format
 * @param {string} email - Email to validate
 * @returns {Object} { valid: boolean, error: string }
 */
export const validateEmail = (email) => {
    if (!email || email.trim() === '') {
        return { valid: false, error: 'Email is required' };
    }
    
    // RFC 5322 compliant email regex (simplified)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    if (!emailRegex.test(email)) {
        return { valid: false, error: 'Please enter a valid email address' };
    }
    
    // Check for common typos
    const commonDomains = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com'];
    const domain = email.split('@')[1]?.toLowerCase();
    
    if (domain && domain.includes('..')) {
        return { valid: false, error: 'Email domain contains consecutive dots' };
    }
    
    return { valid: true, error: null };
};

// ============================================
// 🔐 PASSWORD VALIDATION
// ============================================

/**
 * Validate password strength and requirements
 * @param {string} password - Password to validate
 * @returns {Object} { valid: boolean, error: string, strength: string }
 */
export const validatePassword = (password) => {
    if (!password || password.trim() === '') {
        return { valid: false, error: 'Password is required', strength: 'none' };
    }
    
    if (password.length < 8) {
        return { valid: false, error: 'Password must be at least 8 characters', strength: 'weak' };
    }
    
    // Check password strength
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
    
    let strength = 'weak';
    let strengthScore = 0;
    
    if (password.length >= 8) strengthScore++;
    if (password.length >= 12) strengthScore++;
    if (hasUpperCase) strengthScore++;
    if (hasLowerCase) strengthScore++;
    if (hasNumbers) strengthScore++;
    if (hasSpecialChar) strengthScore++;
    
    if (strengthScore <= 2) {
        strength = 'weak';
        return { 
            valid: false, 
            error: 'Password is too weak. Add uppercase, numbers, or special characters', 
            strength 
        };
    } else if (strengthScore <= 4) {
        strength = 'medium';
    } else {
        strength = 'strong';
    }
    
    // Common password check
    const commonPasswords = ['password', '12345678', 'qwerty', 'abc12345', 'password123'];
    if (commonPasswords.includes(password.toLowerCase())) {
        return { 
            valid: false, 
            error: 'This password is too common. Please choose a more secure one', 
            strength: 'weak' 
        };
    }
    
    return { valid: true, error: null, strength };
};

/**
 * Check if password and confirm password match
 * @param {string} password - Original password
 * @param {string} confirmPassword - Confirmation password
 * @returns {Object} { valid: boolean, error: string }
 */
export const validatePasswordMatch = (password, confirmPassword) => {
    if (!confirmPassword || confirmPassword.trim() === '') {
        return { valid: false, error: 'Please confirm your password' };
    }
    
    if (password !== confirmPassword) {
        return { valid: false, error: 'Passwords do not match' };
    }
    
    return { valid: true, error: null };
};

// ============================================
// 👤 NAME VALIDATION
// ============================================

/**
 * Validate full name
 * @param {string} name - Name to validate
 * @returns {Object} { valid: boolean, error: string }
 */
export const validateName = (name) => {
    if (!name || name.trim() === '') {
        return { valid: false, error: 'Name is required' };
    }
    
    if (name.trim().length < 2) {
        return { valid: false, error: 'Name must be at least 2 characters' };
    }
    
    if (name.length > 100) {
        return { valid: false, error: 'Name is too long' };
    }
    
    // Allow letters, spaces, hyphens, and apostrophes
    const nameRegex = /^[a-zA-Z\s'-]+$/;
    if (!nameRegex.test(name)) {
        return { valid: false, error: 'Name contains invalid characters' };
    }
    
    return { valid: true, error: null };
};

// ============================================
// 🎓 ROLE VALIDATION
// ============================================

/**
 * Validate user role selection
 * @param {string} role - Role to validate
 * @returns {Object} { valid: boolean, error: string }
 */
export const validateRole = (role) => {
    if (!role || role.trim() === '') {
        return { valid: false, error: 'Please select an account type' };
    }
    
    const validRoles = ['student', 'faculty'];
    if (!validRoles.includes(role.toLowerCase())) {
        return { valid: false, error: 'Invalid account type selected' };
    }
    
    return { valid: true, error: null };
};

// ============================================
// 📝 FORM VALIDATION
// ============================================

/**
 * Validate complete signup form
 * @param {Object} formData - Form data object
 * @returns {Object} { valid: boolean, errors: Object }
 */
export const validateSignupForm = (formData) => {
    const errors = {};
    let isValid = true;
    
    // Validate name
    const nameValidation = validateName(formData.name);
    if (!nameValidation.valid) {
        errors.name = nameValidation.error;
        isValid = false;
    }
    
    // Validate email
    const emailValidation = validateEmail(formData.email);
    if (!emailValidation.valid) {
        errors.email = emailValidation.error;
        isValid = false;
    }
    
    // Validate password
    const passwordValidation = validatePassword(formData.password);
    if (!passwordValidation.valid) {
        errors.password = passwordValidation.error;
        isValid = false;
    }
    
    // Validate password match
    const matchValidation = validatePasswordMatch(formData.password, formData.confirmPassword);
    if (!matchValidation.valid) {
        errors.confirmPassword = matchValidation.error;
        isValid = false;
    }
    
    // Validate role
    const roleValidation = validateRole(formData.role);
    if (!roleValidation.valid) {
        errors.role = roleValidation.error;
        isValid = false;
    }
    
    return { valid: isValid, errors, passwordStrength: passwordValidation.strength };
};

/**
 * Validate complete login form
 * @param {Object} formData - Form data object
 * @returns {Object} { valid: boolean, errors: Object }
 */
export const validateLoginForm = (formData) => {
    const errors = {};
    let isValid = true;
    
    // Validate email
    const emailValidation = validateEmail(formData.email);
    if (!emailValidation.valid) {
        errors.email = emailValidation.error;
        isValid = false;
    }
    
    // Validate password exists
    if (!formData.password || formData.password.trim() === '') {
        errors.password = 'Password is required';
        isValid = false;
    }
    
    return { valid: isValid, errors };
};

// ============================================
// 🎨 UI HELPER FUNCTIONS
// ============================================

/**
 * Display error message on input field
 * @param {HTMLElement} inputElement - Input element
 * @param {string} errorMessage - Error message to display
 */
export const showError = (inputElement, errorMessage) => {
    if (!inputElement) return;
    
    // Remove existing error
    clearError(inputElement);
    
    // Add error class to input
    inputElement.classList.add('error');
    
    // Create error message element
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = errorMessage;
    errorDiv.style.cssText = `
        color: #EF4444;
        font-size: 0.875rem;
        margin-top: 0.25rem;
        animation: slideDown 0.2s ease-out;
    `;
    
    // Insert error message after input
    inputElement.parentElement.appendChild(errorDiv);
};

/**
 * Clear error message from input field
 * @param {HTMLElement} inputElement - Input element
 */
export const clearError = (inputElement) => {
    if (!inputElement) return;
    
    inputElement.classList.remove('error');
    
    const errorMessage = inputElement.parentElement.querySelector('.error-message');
    if (errorMessage) {
        errorMessage.remove();
    }
};

/**
 * Clear all form errors
 * @param {HTMLElement} formElement - Form element
 */
export const clearAllErrors = (formElement) => {
    if (!formElement) return;
    
    const inputs = formElement.querySelectorAll('input, select');
    inputs.forEach(input => clearError(input));
};

/**
 * Show password strength indicator
 * @param {HTMLElement} passwordInput - Password input element
 * @param {string} strength - Strength level ('weak', 'medium', 'strong')
 */
export const showPasswordStrength = (passwordInput, strength) => {
    if (!passwordInput) return;
    
    // Remove existing strength indicator
    const existing = passwordInput.parentElement.querySelector('.password-strength');
    if (existing) existing.remove();
    
    if (!strength || strength === 'none') return;
    
    const strengthDiv = document.createElement('div');
    strengthDiv.className = 'password-strength';
    
    const colors = {
        weak: '#EF4444',
        medium: '#F59E0B',
        strong: '#10B981'
    };
    
    strengthDiv.innerHTML = `
        <div style="display: flex; gap: 4px; margin-top: 0.5rem;">
            <div style="flex: 1; height: 4px; background: ${strength === 'weak' ? colors.weak : '#E5E7EB'}; border-radius: 2px;"></div>
            <div style="flex: 1; height: 4px; background: ${strength === 'medium' || strength === 'strong' ? colors.medium : '#E5E7EB'}; border-radius: 2px;"></div>
            <div style="flex: 1; height: 4px; background: ${strength === 'strong' ? colors.strong : '#E5E7EB'}; border-radius: 2px;"></div>
        </div>
        <div style="font-size: 0.75rem; margin-top: 0.25rem; color: ${colors[strength]};">
            Password strength: ${strength.charAt(0).toUpperCase() + strength.slice(1)}
        </div>
    `;
    
    passwordInput.parentElement.appendChild(strengthDiv);
};

console.log("✅ Validation module loaded successfully");
