# 🎓 QuizMaster - Comprehensive Quiz Management System

A full-stack, production-ready quiz platform for educational institutions with role-based access control, advanced analytics, and anti-cheating mechanisms.

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Setup & Installation](#setup--installation)
- [Database Schema](#database-schema)
- [API Documentation](#api-documentation)
- [Deployment](#deployment)
- [Security](#security)
- [Contributing](#contributing)

## ✨ Features

### 👨‍🏫 Faculty Features

- ✅ Secure login & profile management
- ✅ Create, edit, delete quizzes with multiple question types:
  - Multiple Choice Questions (MCQ)
  - True/False
  - Fill in the Blanks
  - Multi-select
  - Image-based questions
  - Coding/Descriptive answers
- ✅ Quiz controls:
  - Time limits
  - Negative marking
  - Shuffle questions & options
  - Section-wise quizzes
- ✅ Schedule quizzes (start & end date/time)
- ✅ Assign quizzes to individuals/groups/classes
- ✅ Question Bank management
- ✅ Import questions via Excel/CSV
- ✅ Auto-grading + manual grading support
- ✅ Comprehensive analytics dashboard
- ✅ Export results (PDF/Excel)

### 🎓 Student Features

- ✅ Secure login & profile management
- ✅ Dashboard with upcoming & completed quizzes
- ✅ Quiz attempt with:
  - Countdown timer
  - Auto-save answers
  - Resume on network failure
- ✅ Instant or delayed results
- ✅ Detailed feedback & explanations
- ✅ Performance analytics & progress tracking
- ✅ Anti-cheating mechanisms:
  - Tab switch detection
  - Full-screen enforcement
  - Copy/paste prevention

### 🛠️ Admin Features

- ✅ User management (Faculty/Students)
- ✅ Approve/reject faculty accounts
- ✅ Create institutions, departments, courses
- ✅ System usage monitoring
- ✅ Activity logs
- ✅ Flag suspicious behavior
- ✅ Broadcast announcements

### ⚡ Advanced Features

- ✅ Offline support with auto-sync (PWA)
- ✅ Email & push notifications
- ✅ Dark/light mode support
- ✅ Multi-language support (i18n ready)
- ✅ Leaderboards (class-wise, institution-wise)
- ✅ Online proctoring (optional)
- ✅ Rate limiting & abuse protection

## 🛠️ Tech Stack

### Frontend

- **HTML5, CSS3** - Modern, responsive UI
- **JavaScript (ES6+)** - Client-side logic
- **Firebase SDK v9+** - Authentication & Firestore

### Backend

- **Firebase Cloud Functions** - Serverless backend
- **Node.js & Express** - API framework
- **Firestore** - NoSQL database
- **Firebase Storage** - File storage

### Additional Tools

- **Nodemailer** - Email notifications
- **XLSX/CSV-Parser** - Import/export
- **PDFKit** - PDF generation
- **JWT** - Token-based auth

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     CLIENT LAYER                        │
│  (HTML/CSS/JS + Firebase SDK - Web, Mobile, PWA)      │
└───────────────────────┬─────────────────────────────────┘
                        │
                        │ HTTPS/WebSocket
                        │
┌───────────────────────▼─────────────────────────────────┐
│              FIREBASE AUTHENTICATION                     │
│        (JWT, Role-based Access Control)                 │
└───────────────────────┬─────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────┐
│           FIREBASE CLOUD FUNCTIONS (API)                │
│  ┌─────────────────────────────────────────────────┐   │
│  │  Auth Module  │  Quiz Module  │  Submission     │   │
│  │  Analytics    │  Admin Module │  Notifications  │   │
│  │  Security     │  Proctoring   │  Scheduler      │   │
│  └─────────────────────────────────────────────────┘   │
└───────────────────────┬─────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────┐
│                 FIRESTORE DATABASE                       │
│  ┌─────────────────────────────────────────────────┐   │
│  │ users │ quizzes │ submissions │ notifications   │   │
│  │ questionBank │ institutions │ sessions │ logs   │   │
│  └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────┐
│              FIREBASE STORAGE                            │
│  (Images, Exports, Proctoring Data, Profiles)           │
└─────────────────────────────────────────────────────────┘
```

## 📁 Project Structure

```
QuizProject/
├── index.html / home.html          # Landing page
├── login.html                      # Login page
├── signup.html                     # Registration
├── dashboard.html                  # Student dashboard
├── faculty_dashboard.html          # Faculty dashboard
├── create_quiz.html                # Quiz creation
├── quizes.html                     # Quiz list
├── leaderboard.html                # Leaderboards
│
├── css/
│   ├── home.css                    # Styles
│   └── auth.css
│
├── js/
│   ├── firebase-config.js          # Firebase initialization
│   ├── auth.js                     # Authentication logic
│   ├── student.js                  # Student features
│   ├── faculty.js                  # Faculty features
│   ├── leaderboard.js              # Leaderboard logic
│   └── app.js                      # Main app logic
│
├── functions/                      # Firebase Cloud Functions
│   ├── index.js                    # Main entry point
│   ├── package.json                # Dependencies
│   │
│   ├── modules/
│   │   ├── auth.js                 # Auth functions
│   │   ├── quiz.js                 # Quiz CRUD
│   │   ├── submission.js           # Submission handling
│   │   ├── analytics.js            # Analytics engine
│   │   ├── admin.js                # Admin functions
│   │   ├── notifications.js        # Notifications
│   │   ├── security.js             # Security features
│   │   ├── proctoring.js           # Proctoring
│   │   ├── imports.js              # Import/Export
│   │   └── scheduler.js            # Scheduled tasks
│   │
│   └── utils/
│       ├── validators.js           # Input validation
│       ├── helpers.js              # Helper functions
│       └── emailService.js         # Email templates
│
├── firestore.rules                 # Security rules
├── firestore.indexes.json          # Database indexes
├── storage.rules                   # Storage security
├── firebase.json                   # Firebase config
│
├── docs/
│   ├── README.md                   # This file
│   ├── DATABASE_SCHEMA.md          # Database structure
│   ├── API_DOCUMENTATION.md        # API reference
│   ├── DEPLOYMENT_GUIDE.md         # Deployment steps
│   └── ARCHITECTURE.md             # System architecture
│
└── public/
    ├── manifest.json               # PWA manifest
    ├── sw.js                       # Service worker
    └── assets/                     # Images, icons
```

## 🚀 Setup & Installation

### Prerequisites

- Node.js (v18+)
- npm or yarn
- Firebase CLI
- Firebase project

### Step 1: Clone & Install

```bash
# Clone the repository
git clone <your-repo-url>
cd QuizProject

# Install Firebase CLI globally
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize Firebase (if not already done)
firebase init
```

### Step 2: Configure Firebase

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project
3. Enable Authentication (Email/Password)
4. Create Firestore Database
5. Enable Firebase Storage
6. Get your Firebase config and update `js/firebase-config.js`:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_ID",
  appId: "YOUR_APP_ID",
};
```

### Step 3: Install Cloud Functions Dependencies

```bash
cd functions
npm install
cd ..
```

### Step 4: Deploy Security Rules

```bash
firebase deploy --only firestore:rules
firebase deploy --only storage:rules
```

### Step 5: Deploy Cloud Functions

```bash
firebase deploy --only functions
```

### Step 6: Deploy Hosting

```bash
firebase deploy --only hosting
```

### Step 7: Set Environment Variables

```bash
firebase functions:config:set email.user="your-email@gmail.com"
firebase functions:config:set email.password="your-app-password"
firebase functions:config:set jwt.secret="your-secret-key"
```

### Step 8: Create First Admin User

After deployment, manually create an admin user in Firestore:

```javascript
// In Firestore Console
users/{uid}:
{
  email: "admin@yourdomain.com",
  role: "admin",
  status: "active",
  displayName: "Admin",
  createdAt: [current timestamp]
}
```

Then set custom claims via Firebase CLI:

```bash
firebase functions:shell
> admin.auth().setCustomUserClaims('USER_UID', {role: 'admin', status: 'active'})
```

## 📊 Database Schema

See [DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) for detailed database structure.

### Core Collections

1. **users** - User profiles with roles (student/faculty/admin)
2. **quizzes** - Quiz metadata and settings
3. **quizzes/{id}/questions** - Quiz questions (subcollection)
4. **submissions** - Student quiz submissions
5. **quizSessions** - Active quiz sessions
6. **questionBank** - Reusable questions
7. **notifications** - User notifications
8. **institutions** - Educational institutions
9. **announcements** - System-wide announcements
10. **adminLogs** - Activity logs

## 📖 API Documentation

See [API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md) for complete API reference.

### Key Endpoints (Cloud Functions)

#### Authentication

- `auth.onUserCreate` - Trigger on user creation
- `auth.registerFaculty` - Register faculty (requires approval)
- `auth.updateUserRole` - Update user role (admin only)

#### Quiz Management

- `quiz.createQuiz` - Create new quiz
- `quiz.updateQuiz` - Update quiz
- `quiz.publishQuiz` - Publish quiz
- `quiz.getQuizForStudent` - Get quiz for student

#### Submissions

- `submission.submitQuiz` - Submit quiz answers
- `submission.saveQuizProgress` - Auto-save progress
- `submission.manualGrading` - Manual grading

#### Analytics

- `analytics.getFacultyAnalytics` - Faculty dashboard analytics
- `analytics.getStudentAnalytics` - Student performance
- `analytics.getLeaderboard` - Leaderboard data

#### Admin

- `admin.approveFaculty` - Approve faculty request
- `admin.suspendUser` - Suspend user
- `admin.getSystemStats` - System statistics
- `admin.broadcastAnnouncement` - Send announcements

## 🔐 Security

### Authentication

- Firebase Authentication with email/password
- JWT tokens with custom claims for roles
- Role-based access control (RBAC)

### Firestore Security Rules

- User can only read/write their own data
- Faculty can only modify their quizzes
- Students can only submit their own quiz attempts
- Admins have elevated permissions

### Anti-Cheating Measures

- Tab switch detection
- Full-screen mode enforcement
- Copy/paste prevention
- Proctoring snapshots (optional)
- Time tracking
- Suspicious activity logging

### Rate Limiting

- 100 requests per minute per IP
- Prevents abuse and DDoS attacks

## 🚀 Deployment

See [DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md) for detailed deployment instructions.

### Quick Deploy

```bash
# Deploy everything
firebase deploy

# Deploy specific services
firebase deploy --only hosting
firebase deploy --only functions
firebase deploy --only firestore:rules
```

### Hosting Options

- Firebase Hosting (recommended)
- Vercel
- Netlify
- AWS Amplify

## 📱 PWA Support

The application is PWA-ready with:

- Service Worker for offline support
- Manifest file for installability
- Caching strategies
- Background sync

## 🌍 Internationalization (i18n)

Ready for multi-language support:

- Structured for translation files
- Language preference in user profile
- Easy to add new languages

## 📈 Performance Optimizations

- Firestore compound indexes for fast queries
- Lazy loading of components
- Image optimization
- CDN delivery via Firebase Hosting
- Caching strategies

## 🧪 Testing

```bash
# Run Firebase emulators
firebase emulators:start

# Test functions locally
cd functions
npm test
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## 📄 License

This project is licensed under the MIT License.

## 👥 Support

For support, email support@quizmaster.com or open an issue.

## 🎯 Roadmap

- [ ] Mobile apps (React Native)
- [ ] LMS integration (Moodle, Google Classroom)
- [ ] AI-powered question generation
- [ ] Adaptive quiz difficulty
- [ ] Video recording proctoring
- [ ] Blockchain-based certificates
- [ ] Real-time collaborative quizzes

## 🙏 Acknowledgments

- Firebase for backend infrastructure
- Contributors and testers
- Educational institutions for feedback

---

**Built with ❤️ for education**
