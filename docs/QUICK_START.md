# ⚡ Quick Start Guide - QuizMaster

Get QuizMaster up and running in under 30 minutes!

## 🎯 What You'll Build

A complete quiz management system with:

- ✅ Student, Faculty, and Admin roles
- ✅ Quiz creation and management
- ✅ Real-time submissions and grading
- ✅ Analytics and leaderboards
- ✅ PWA with offline support
- ✅ Anti-cheating mechanisms

## 📦 What's Included

```
✓ Frontend (HTML/CSS/JS) - Already built!
✓ Backend (Firebase Cloud Functions) - Complete!
✓ Database (Firestore) - Configured!
✓ Authentication - Role-based!
✓ Security Rules - Production-ready!
✓ PWA Support - Offline enabled!
✓ Documentation - Comprehensive!
```

## 🚀 Quick Setup (3 Steps)

### Step 1: Firebase Setup (10 minutes)

1. **Create Firebase Project:**
   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Click "Add project"
   - Name it (e.g., "QuizMaster")
   - Disable Google Analytics (optional)
   - Click "Create project"

2. **Enable Services:**

   ```
   Authentication → Get Started → Email/Password → Enable
   Firestore Database → Create Database → Start in test mode → Next → Done
   Storage → Get Started → Start in test mode → Done
   Functions → Upgrade to Blaze Plan (pay-as-you-go, generous free tier)
   ```

3. **Get Configuration:**
   - Go to Project Settings (gear icon)
   - Scroll to "Your apps"
   - Click Web icon (</>)
   - Register app (name: "QuizMaster Web")
   - Copy the config object

4. **Update Your Code:**
   Open `js/firebase-config.js` and replace:
   ```javascript
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "YOUR_PROJECT.firebaseapp.com",
     projectId: "YOUR_PROJECT_ID",
     storageBucket: "YOUR_PROJECT.appspot.com",
     messagingSenderId: "YOUR_SENDER_ID",
     appId: "YOUR_APP_ID",
   };
   ```

### Step 2: Deploy Backend (10 minutes)

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize project
cd QuizProject
firebase init

# Select:
# - Firestore (use existing rules)
# - Functions (JavaScript, ESLint, install dependencies)
# - Hosting (use '.' as public directory, configure as SPA: yes)
# - Storage (use existing rules)

# Select your Firebase project from the list

# Deploy everything
firebase deploy
```

**That's it!** Your backend is live! 🎉

### Step 3: Create Admin User (5 minutes)

1. **Create user in Authentication:**
   - Firebase Console → Authentication → Add User
   - Email: `admin@yourdomain.com`
   - Password: (create strong password)
   - Copy the User UID

2. **Create user document in Firestore:**
   - Firestore → Start Collection → Collection ID: `users`
   - Document ID: (paste the UID)
   - Add fields:
     ```json
     {
       "uid": "[the-uid]",
       "email": "admin@yourdomain.com",
       "displayName": "Admin",
       "role": "admin",
       "status": "active",
       "createdAt": [Click "Add field" → Type: timestamp → Use server timestamp]
     }
     ```

3. **Set custom claims:**
   ```bash
   firebase functions:shell
   ```
   Then run:
   ```javascript
   const admin = require("firebase-admin");
   admin
     .auth()
     .setCustomUserClaims("[the-uid]", { role: "admin", status: "active" });
   ```
   Press Ctrl+C to exit

## ✅ Verify Installation

1. **Open your app:**
   - If using Firebase Hosting: `https://your-project.web.app`
   - If local: Open `home.html` in browser

2. **Test login:**
   - Go to login page
   - Use admin credentials
   - Should redirect to dashboard

3. **Test features:**
   - Create a quiz (as faculty)
   - Take a quiz (as student)
   - View analytics
   - Check leaderboard

## 🎓 Usage Examples

### Creating Your First Quiz

1. Login as faculty or admin
2. Go to "Create Quiz"
3. Fill in:
   - Title: "Sample Quiz"
   - Duration: 30 minutes
   - Add 5 questions (mix of MCQ and True/False)
4. Click "Publish Quiz"
5. Share quiz code with students

### Student Takes Quiz

1. Login as student
2. Go to "Available Quizzes"
3. Enter quiz code or select from list
4. Click "Start Quiz"
5. Answer questions
6. Submit
7. View results immediately (if enabled)

### Faculty Views Results

1. Login as faculty
2. Go to "My Quizzes"
3. Click on quiz name
4. View "Submissions" tab
5. See student performance
6. Export to PDF/Excel

### Admin Management

1. Login as admin
2. Go to "Admin Dashboard"
3. Approve pending faculty registrations
4. Manage users
5. View system statistics
6. Send announcements

## 🔧 Configuration Options

### Email Notifications

```bash
firebase functions:config:set email.user="your-email@gmail.com"
firebase functions:config:set email.password="your-app-password"

# Redeploy functions
firebase deploy --only functions
```

### Custom Domain

```bash
# In Firebase Console
Hosting → Add custom domain → Follow DNS instructions
```

### Enable PWA Install

Already enabled! Users can "Add to Home Screen" on mobile devices.

## 📚 Learning Resources

### For Faculty

- **Creating Quizzes:** [Video Tutorial](#) _(Coming soon)_
- **Import Questions:** Use Excel template in `/docs/templates/`
- **Analytics Guide:** See dashboard tooltips

### For Students

- **Taking Quizzes:** Simply login and browse available quizzes
- **Tracking Progress:** Check dashboard for statistics
- **Leaderboards:** See your rank among peers

### For Admins

- **User Management:** Approve faculty, manage students
- **System Monitoring:** Check activity logs
- **Announcements:** Broadcast messages to all users

## 🐛 Troubleshooting

### "Permission Denied" Errors

```bash
# Redeploy security rules
firebase deploy --only firestore:rules
firebase deploy --only storage:rules
```

### Functions Not Working

```bash
# Check function logs
firebase functions:log

# Redeploy specific function
firebase deploy --only functions:quiz
```

### "Module not found" in Functions

```bash
cd functions
npm install
firebase deploy --only functions
```

### Can't Login

- Check Firebase Authentication is enabled
- Verify user exists in Firestore
- Check custom claims are set
- Clear browser cache

## 📊 Next Steps

### Immediate (Day 1)

- [ ] Create sample quizzes
- [ ] Add sample students (for testing)
- [ ] Test all user flows
- [ ] Customize branding (colors, logo)

### Short-term (Week 1)

- [ ] Import question bank
- [ ] Set up email notifications
- [ ] Create user groups/classes
- [ ] Configure institutions

### Long-term (Month 1)

- [ ] Train faculty members
- [ ] Onboard students
- [ ] Set up backup strategy
- [ ] Monitor and optimize performance

## 🎨 Customization

### Change Theme Colors

Edit CSS files:

```css
/* home.css */
:root {
  --primary-color: #667eea; /* Change to your brand color */
  --secondary-color: #764ba2;
}
```

### Update Logo

Replace in HTML files:

```html
<div class="brand-text">YOUR BRAND</div>
```

### Modify Email Templates

Edit `functions/utils/emailService.js`:

```javascript
const emailTemplates = {
  welcome: (name) => `
        <!-- Your custom HTML email template -->
    `,
};
```

## 💡 Pro Tips

1. **Start Small:** Begin with one class/department
2. **Test Thoroughly:** Create test accounts for each role
3. **Monitor Costs:** Firebase has generous free tier, but monitor usage
4. **Backup Regularly:** Export Firestore data weekly
5. **Gather Feedback:** Ask users for improvement suggestions
6. **Stay Updated:** Check Firebase updates regularly

## 📞 Support

### Community

- GitHub Issues: [Report bugs](#)
- Discord: [Join community](#)
- Email: support@quizmaster.com

### Documentation

- **Full Documentation:** `/docs/README.md`
- **API Reference:** `/docs/API_DOCUMENTATION.md`
- **Database Schema:** `/docs/DATABASE_SCHEMA.md`
- **Deployment Guide:** `/docs/DEPLOYMENT_GUIDE.md`

## 🎯 Feature Checklist

### Core Features (Included)

- [x] User authentication (Email/Password)
- [x] Role-based access control (Student/Faculty/Admin)
- [x] Quiz creation (multiple question types)
- [x] Quiz scheduling
- [x] Auto-grading
- [x] Manual grading (descriptive questions)
- [x] Real-time submissions
- [x] Analytics dashboard
- [x] Leaderboards
- [x] Export results (PDF/Excel)
- [x] Import questions (Excel/CSV)
- [x] Anti-cheating (tab detection, full-screen)
- [x] PWA support (offline mode)
- [x] Email notifications
- [x] Question bank
- [x] Admin panel

### Advanced Features (Optional)

- [ ] Video proctoring (requires additional setup)
- [ ] LMS integration
- [ ] Mobile apps
- [ ] AI question generation
- [ ] Blockchain certificates

## 🚀 Scaling Your Application

### For Small Scale (< 1000 users)

Current setup is perfect! Firebase free tier is sufficient.

### For Medium Scale (1000 - 10,000 users)

- Upgrade to Blaze plan
- Enable Cloud CDN
- Optimize database queries
- Implement caching

### For Large Scale (10,000+ users)

- Multi-region deployment
- Database sharding
- Load balancing
- Dedicated support

## 🎉 Success!

You now have a fully functional quiz management system!

**What to do next:**

1. ⭐ Star the GitHub repo
2. 📧 Share with your team
3. 📝 Customize for your needs
4. 🚀 Deploy to production
5. 📊 Monitor and improve

---

**Happy Quizzing! 🎓**

_Built with ❤️ for education_
