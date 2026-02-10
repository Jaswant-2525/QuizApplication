/**
 * ========================================
 * EMAIL SERVICE - Utility Functions
 * ========================================
 */

const nodemailer = require('nodemailer');
const functions = require('firebase-functions');

// Email templates
const emailTemplates = {
    welcome: (name) => `
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                .button { display: inline-block; padding: 12px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
                .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🎓 Welcome to QuizMaster!</h1>
                </div>
                <div class="content">
                    <h2>Hello ${name}!</h2>
                    <p>Welcome to QuizMaster - the ultimate quiz platform for students and educators.</p>
                    <p>Your account has been successfully created. You can now:</p>
                    <ul>
                        <li>Take quizzes and test your knowledge</li>
                        <li>Track your progress and performance</li>
                        <li>Compete on leaderboards</li>
                        <li>Earn badges and achievements</li>
                    </ul>
                    <a href="https://your-domain.com/dashboard" class="button">Go to Dashboard</a>
                </div>
                <div class="footer">
                    <p>© 2026 QuizMaster. All rights reserved.</p>
                    <p>If you didn't create this account, please ignore this email.</p>
                </div>
            </div>
        </body>
        </html>
    `,

    quizAssigned: (name, quizTitle, facultyName, dueDate) => `
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: #4CAF50; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                .button { display: inline-block; padding: 12px 30px; background: #4CAF50; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>📝 New Quiz Assigned</h1>
                </div>
                <div class="content">
                    <h2>Hello ${name}!</h2>
                    <p><strong>${facultyName}</strong> has assigned you a new quiz:</p>
                    <h3>${quizTitle}</h3>
                    <p><strong>Due Date:</strong> ${dueDate}</p>
                    <p>Login to your dashboard to start the quiz.</p>
                    <a href="https://your-domain.com/quiz" class="button">Start Quiz</a>
                </div>
            </div>
        </body>
        </html>
    `,

    resultAvailable: (name, quizTitle, score, percentage, passed) => `
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: ${passed ? '#4CAF50' : '#FF5722'}; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                .score-box { background: white; padding: 20px; border-radius: 10px; text-align: center; margin: 20px 0; }
                .score { font-size: 48px; font-weight: bold; color: ${passed ? '#4CAF50' : '#FF5722'}; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>${passed ? '🎉' : '📊'} Quiz Results Available</h1>
                </div>
                <div class="content">
                    <h2>Hello ${name}!</h2>
                    <p>Your results for "<strong>${quizTitle}</strong>" are now available.</p>
                    <div class="score-box">
                        <div class="score">${percentage.toFixed(1)}%</div>
                        <p>You scored ${score} points</p>
                        <p><strong>${passed ? 'Congratulations! You passed! 🎉' : 'Keep practicing! 💪'}</strong></p>
                    </div>
                    <p>View your detailed results and feedback in the dashboard.</p>
                </div>
            </div>
        </body>
        </html>
    `,

    facultyApproved: (name) => `
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: #2196F3; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                .button { display: inline-block; padding: 12px 30px; background: #2196F3; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>✅ Faculty Account Approved</h1>
                </div>
                <div class="content">
                    <h2>Hello ${name}!</h2>
                    <p>Great news! Your faculty account has been approved by the administrator.</p>
                    <p>You can now:</p>
                    <ul>
                        <li>Create and manage quizzes</li>
                        <li>Assign quizzes to students</li>
                        <li>View student performance analytics</li>
                        <li>Export results and reports</li>
                    </ul>
                    <a href="https://your-domain.com/faculty" class="button">Go to Faculty Dashboard</a>
                </div>
            </div>
        </body>
        </html>
    `
};

/**
 * Send welcome email
 */
async function sendWelcomeEmail(email, name) {
    const mailOptions = {
        from: `QuizMaster <${functions.config().email?.user || 'noreply@quizmaster.com'}>`,
        to: email,
        subject: 'Welcome to QuizMaster! 🎓',
        html: emailTemplates.welcome(name)
    };

    // In production, send email
    // await transporter.sendMail(mailOptions);
    console.log(`Welcome email would be sent to ${email}`);
}

/**
 * Send verification email
 */
async function sendVerificationEmail(email, name, verificationLink) {
    const mailOptions = {
        from: `QuizMaster <${functions.config().email?.user || 'noreply@quizmaster.com'}>`,
        to: email,
        subject: 'Verify Your Email - QuizMaster',
        html: `
            <h2>Hello ${name}!</h2>
            <p>Please verify your email address by clicking the link below:</p>
            <a href="${verificationLink}">Verify Email</a>
            <p>This link will expire in 24 hours.</p>
        `
    };

    console.log(`Verification email would be sent to ${email}`);
}

/**
 * Send quiz assigned notification
 */
async function sendQuizAssignedEmail(email, name, quizTitle, facultyName, dueDate) {
    const mailOptions = {
        from: `QuizMaster <${functions.config().email?.user || 'noreply@quizmaster.com'}>`,
        to: email,
        subject: `New Quiz Assigned: ${quizTitle}`,
        html: emailTemplates.quizAssigned(name, quizTitle, facultyName, dueDate)
    };

    console.log(`Quiz assigned email would be sent to ${email}`);
}

/**
 * Send result available notification
 */
async function sendResultEmail(email, name, quizTitle, score, percentage, passed) {
    const mailOptions = {
        from: `QuizMaster <${functions.config().email?.user || 'noreply@quizmaster.com'}>`,
        to: email,
        subject: `Quiz Results: ${quizTitle}`,
        html: emailTemplates.resultAvailable(name, quizTitle, score, percentage, passed)
    };

    console.log(`Result email would be sent to ${email}`);
}

module.exports = {
    sendWelcomeEmail,
    sendVerificationEmail,
    sendQuizAssignedEmail,
    sendResultEmail,
    emailTemplates
};
