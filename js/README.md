# QuizVerse - Firebase Backend Integration Guide

## 📁 File Structure

```
QuizProject/
├── js/
│   ├── firebase-config.js   # Firebase initialization & exports
│   ├── auth.js               # Authentication (login, signup, role-check)
│   ├── student.js            # Student dashboard & quiz-taking logic
│   ├── faculty.js            # Faculty dashboard & quiz creation logic
│   ├── leaderboard.js        # Global leaderboard logic
│   └── app.js                # Main entry point (auto-detects page)
├── login.html
├── signup.html
├── dashboard.html            # Student Dashboard
├── faculty_dashbaord.html    # Faculty Dashboard
├── create_quiz.html          # Quiz Creator
├── quizes.html               # Available Quizzes
├── leadersboard.html         # Global Leaderboard
└── home.html
```

---

## 🔧 Setup Instructions

### Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Add Project" and follow the setup wizard
3. Enable **Authentication** → Email/Password (and optionally Google)
4. Enable **Cloud Firestore** → Start in test mode (update rules for production)

### Step 2: Get Firebase Config

1. In Firebase Console → Project Settings → Your Apps → Add Web App
2. Copy the `firebaseConfig` object
3. Paste it into `js/firebase-config.js` (replace the placeholder values)

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID",
};
```

### Step 3: Set Firestore Security Rules

Go to Firestore → Rules and use these rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users collection
    match /users/{userId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null && request.auth.uid == userId;
      allow update: if request.auth != null && request.auth.uid == userId;
    }

    // Quizzes collection
    match /quizzes/{quizId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null &&
                       get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'faculty';
      allow update, delete: if request.auth != null &&
                               resource.data.createdBy == request.auth.uid;
    }

    // Submissions collection
    match /submissions/{submissionId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null &&
                       request.resource.data.studentId == request.auth.uid;
    }
  }
}
```

---

## 📝 HTML Integration Snippets

Add these `<script>` tags to your HTML files. Place them just before the closing `</body>` tag.

### Option A: Single Import (Recommended - Auto-Detection)

Add this ONE line to ALL your HTML pages:

```html
<script type="module" src="js/app.js"></script>
```

The `app.js` file automatically detects which page you're on and initializes the correct module.

---

### Option B: Page-Specific Imports

If you prefer more control, use these specific imports:

#### login.html

```html
<script type="module">
  import { initLoginPage } from "./js/auth.js";
  initLoginPage();
</script>
```

#### signup.html

```html
<script type="module">
  import { initSignupPage } from "./js/auth.js";
  initSignupPage();
</script>
```

#### dashboard.html (Student)

```html
<script type="module">
  import { initStudentDashboard } from "./js/student.js";
  initStudentDashboard();
</script>
```

#### quizes.html

```html
<script type="module">
  import { initQuizzesPage } from "./js/student.js";
  initQuizzesPage();
</script>
```

#### leadersboard.html

```html
<script type="module">
  import { initLeaderboardPage } from "./js/leaderboard.js";
  initLeaderboardPage();
</script>
```

#### faculty_dashbaord.html

```html
<script type="module">
  import { initFacultyDashboard } from "./js/faculty.js";
  initFacultyDashboard();
</script>
```

#### create_quiz.html

```html
<script type="module">
  import { initCreateQuizPage } from "./js/faculty.js";
  initCreateQuizPage();
</script>
```

---

## 📊 Database Schema

### users Collection

```javascript
{
    uid: "firebase_auth_uid",
    email: "user@example.com",
    name: "John Doe",
    role: "student" | "faculty",
    stats: {
        quizzesTaken: 0,
        avgScore: 0,
        points: 0
    },
    createdAt: Timestamp
}
```

### quizzes Collection

```javascript
{
    title: "Python Basics",
    description: "Test your Python knowledge",
    difficulty: "Easy" | "Medium" | "Hard",
    createdBy: "faculty_uid",
    category: "Programming",
    timing: {
        start: Timestamp,
        end: Timestamp
    },
    questions: [
        {
            text: "What is Python?",
            options: ["A snake", "A programming language", "A game", "A movie"],
            correctIndex: 1
        }
    ],
    createdAt: Timestamp
}
```

### submissions Collection

```javascript
{
    studentId: "student_uid",
    quizId: "quiz_document_id",
    score: 85,
    correctAnswers: 17,
    wrongAnswers: 3,
    answers: [1, 0, 2, 3, ...],
    submittedAt: Timestamp
}
```

---

## 🔐 Authentication Flow

1. **Sign Up**: User creates account with email/password + selects role (student/faculty)
2. **Login**: User logs in → system checks role → redirects to appropriate dashboard
3. **Protection**: Each protected page calls `checkAuth(requiredRole)` to verify access

### Role-Based Redirects:

- **Students** → `dashboard.html`, `quizes.html`, `leadersboard.html`
- **Faculty** → `faculty_dashbaord.html`, `create_quiz.html`

---

## 🚀 Features

### Student Features

- ✅ View personalized dashboard with stats
- ✅ Browse available (non-expired) quizzes
- ✅ Take quizzes with interactive UI
- ✅ View score and earn points
- ✅ See global leaderboard

### Faculty Features

- ✅ View teaching dashboard with analytics
- ✅ Create quizzes with multiple questions
- ✅ Set difficulty, timing, and description
- ✅ View student submissions and performance

### Leaderboard Features

- ✅ Top 3 podium display
- ✅ Rankings table with stats
- ✅ Search functionality
- ✅ Time period tabs (UI ready)

---

## 🛠️ Troubleshooting

### "Firebase not initialized" error

- Make sure you've replaced the placeholder config in `firebase-config.js`

### CORS errors

- Use a local server (VS Code Live Server extension works great)
- Don't open HTML files directly with `file://` protocol

### "Permission denied" in Firestore

- Check your Firestore security rules
- Make sure the user is authenticated

### Module import errors

- Ensure you're using `type="module"` in script tags
- Check file paths are correct (case-sensitive on some servers)

---

## 📱 Testing Locally

1. Install VS Code extension: **Live Server**
2. Right-click on `login.html` → "Open with Live Server"
3. Create a test student account
4. Create a test faculty account
5. Test the full flow!

---

## 🎯 Next Steps (Optional Enhancements)

- [ ] Add password reset functionality
- [ ] Implement quiz timer
- [ ] Add quiz editing for faculty
- [ ] Implement real-time leaderboard updates
- [ ] Add profile photo upload
- [ ] Implement quiz categories/tags
- [ ] Add email notifications

---

**Built with ❤️ using Firebase v9+ Modular SDK**
