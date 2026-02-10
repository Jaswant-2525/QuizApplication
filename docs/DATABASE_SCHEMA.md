# 📊 Database Schema - QuizMaster

Complete Firestore database structure with field descriptions and relationships.

## 🗂️ Collections Overview

| Collection               | Purpose                        | Access Level                        |
| ------------------------ | ------------------------------ | ----------------------------------- |
| `users`                  | User profiles and metadata     | User-specific + Admin               |
| `quizzes`                | Quiz definitions and settings  | Public (published) + Creator        |
| `quizzes/{id}/questions` | Quiz questions (subcollection) | Creator + Students (when published) |
| `submissions`            | Quiz submissions and results   | Student + Faculty + Admin           |
| `quizSessions`           | Active quiz session tracking   | Student-specific                    |
| `questionBank`           | Reusable question repository   | Faculty-specific                    |
| `notifications`          | User notifications             | User-specific                       |
| `institutions`           | Educational institutions       | All authenticated                   |
| `announcements`          | System-wide messages           | All authenticated                   |
| `adminLogs`              | System activity logs           | Admin only                          |
| `proctoringSnapshots`    | Anti-cheating snapshots        | Faculty + Admin                     |
| `rateLimits`             | API rate limiting              | System only                         |

---

## 📝 Collection Details

### 1. users

**Path:** `/users/{userId}`

**Purpose:** Store user profiles, preferences, and statistics.

**Fields:**

```typescript
{
  uid: string;                    // Firebase Auth UID
  email: string;                  // User email
  displayName: string;            // User's full name
  photoURL: string | null;        // Profile picture URL
  role: 'student' | 'faculty' | 'admin';
  status: 'pending' | 'active' | 'suspended';
  emailVerified: boolean;

  profile: {
    bio: string;
    phone: string;
    institution: string;          // Institution ID
    department: string;
    batch: string;                // For students
    rollNumber: string;           // For students
    qualifications: string[];     // For faculty
  };

  preferences: {
    theme: 'light' | 'dark';
    language: 'en' | 'es' | 'fr';
    emailNotifications: boolean;
    pushNotifications: boolean;
  };

  stats: {
    // Student stats
    totalQuizzes: number;
    completedQuizzes: number;
    averageScore: number;
    totalPoints: number;
    rank: number;
    badges: string[];

    // Faculty stats
    quizzesCreated: number;
    totalStudents: number;
    totalQuestions: number;
  };

  // Faculty-specific fields
  approvalRequest?: {
    requestedAt: Timestamp;
    status: 'pending' | 'approved' | 'rejected';
    reviewedBy: string | null;
    reviewedAt: Timestamp | null;
  };

  // Suspension details
  suspension?: {
    reason: string;
    suspendedBy: string;
    suspendedAt: Timestamp;
    endsAt: Timestamp | null;
    duration: number | null;      // days
  };

  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLogin: Timestamp;
}
```

**Indexes:**

- `role` + `stats.totalPoints` (DESC) - for leaderboards
- `role` + `status` - for user management
- `profile.institution` + `stats.totalPoints` (DESC) - institution leaderboards

---

### 2. quizzes

**Path:** `/quizzes/{quizId}`

**Purpose:** Store quiz metadata, settings, and configuration.

**Fields:**

```typescript
{
  // Basic Info
  title: string;
  description: string;
  subject: string;
  category: string;               // 'math', 'science', 'programming', etc.

  // Creator Info
  createdBy: string;              // Faculty UID
  createdByName: string;
  institution: string;
  department: string;

  // Quiz Settings
  quizCode: string;               // Unique 6-character code
  duration: number;               // minutes
  totalMarks: number;
  passingMarks: number;
  negativeMarking: boolean;
  negativeMarks: number;          // marks deducted per wrong answer

  // Question Settings
  totalQuestions: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showCorrectAnswers: boolean;
  showResultsImmediately: boolean;

  // Scheduling
  scheduledStartTime: Timestamp | null;
  scheduledEndTime: Timestamp | null;

  // Access Control
  assignedTo: string[];           // Array of student IDs or group IDs
  assignmentType: 'open' | 'specific' | 'group' | 'class';
  maxAttempts: number;            // Maximum attempts per student

  // Anti-Cheating Settings
  antiCheat: {
    fullScreenRequired: boolean;
    tabSwitchDetection: boolean;
    copyPasteDisabled: boolean;
    randomizeQuestions: boolean;
    proctoring: boolean;
    faceDetection: boolean;
  };

  // Status
  status: 'draft' | 'published' | 'active' | 'completed' | 'archived';
  isPublished: boolean;

  // Statistics
  stats: {
    totalAttempts: number;
    averageScore: number;
    highestScore: number;
    lowestScore: number;
    passPercentage: number;
  };

  // Timestamps
  createdAt: Timestamp;
  updatedAt: Timestamp;
  publishedAt: Timestamp | null;
  archivedAt: Timestamp | null;
}
```

**Indexes:**

- `createdBy` + `createdAt` (DESC) - faculty quiz list
- `isPublished` + `scheduledStartTime` - upcoming quizzes
- `status` + `scheduledStartTime` - scheduled activation

---

### 3. quizzes/{quizId}/questions

**Path:** `/quizzes/{quizId}/questions/{questionId}`

**Purpose:** Store individual quiz questions (subcollection).

**Fields:**

```typescript
{
  quizId: string;
  questionNumber: number;
  type: 'mcq' | 'true-false' | 'fill-blank' | 'multi-select' | 'descriptive' | 'coding' | 'image-based';

  // Question Content
  text: string;
  imageUrl: string | null;
  codeSnippet: string | null;     // For coding questions

  // MCQ Options
  options: string[];              // For MCQ, multi-select

  // Answers
  correctAnswer: string | string[]; // Single or multiple correct answers
  explanation: string;

  // Grading
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';

  // Metadata
  subject: string;
  topic: string;
  tags: string[];

  createdAt: Timestamp;
}
```

---

### 4. submissions

**Path:** `/submissions/{submissionId}`

**Purpose:** Store student quiz submissions and results.

**Fields:**

```typescript
{
  // Reference IDs
  quizId: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;

  // Quiz Info
  quizTitle: string;
  createdBy: string;              // Faculty UID
  createdByName: string;

  // Submission Data
  answers: {
    [questionId: string]: any;    // Student's answers
  };

  gradingResult: {
    correctAnswers: number;
    incorrectAnswers: number;
    unanswered: number;
    score: number;
    percentage: number;
    passed: boolean;
    grade: string;                // 'A+', 'A', 'B', etc.
    detailedResults: Array<{
      questionId: string;
      questionText: string;
      studentAnswer: any;
      correctAnswer: any;
      isCorrect: boolean;
      earnedMarks: number;
      explanation: string;
    }>;
    autoGradedScore: number;
    totalMarks: number;
    passingPercentage: number;
  };

  // Scoring
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unanswered: number;
  score: number;
  percentage: number;
  passed: boolean;
  grade: string;

  // Manual Grading (for descriptive/coding)
  manualGrades?: {
    [questionId: string]: {
      marks: number;
      feedback: string;
      gradedBy: string;
      gradedAt: Timestamp;
    };
  };

  // Time and Behavior
  timeSpent: number;              // seconds
  tabSwitches: number;
  suspiciousActivity: Array<{
    type: string;
    timestamp: number;
    detectedAt: Timestamp;
  }>;
  flaggedForReview: boolean;

  // Status
  status: 'graded' | 'pending_manual_review' | 'reviewed';

  // Timestamps
  submittedAt: Timestamp;
  gradedAt: Timestamp;
  reviewedAt: Timestamp | null;
}
```

**Indexes:**

- `quizId` + `score` (DESC) - quiz leaderboard
- `studentId` + `submittedAt` (DESC) - student history
- `createdBy` + `submittedAt` (DESC) - faculty submissions

---

### 5. quizSessions

**Path:** `/quizSessions/{sessionId}`

**Purpose:** Track active quiz sessions for auto-save and monitoring.

**Fields:**

```typescript
{
  quizId: string;
  studentId: string;

  // Session Data
  answers: {
    [questionId: string]: any;
  };

  // Status
  status: 'in-progress' | 'completed' | 'abandoned';

  // Anti-Cheating Tracking
  tabSwitches: number;
  suspiciousActivity: Array<{
    type: 'tab_switch' | 'copy_attempt' | 'paste_attempt' | 'fullscreen_exit' | 'no_face_detected' | 'multiple_faces';
    timestamp?: number;
    faceCount?: number;
    detectedAt: Timestamp;
  }>;

  // Timestamps
  startedAt: Timestamp;
  completedAt: Timestamp | null;
  lastSaved: Timestamp;

  // Reference
  submissionId: string | null;    // Link to final submission
}
```

**Indexes:**

- `status` + `startedAt` - for cleanup
- `studentId` + `quizId` - student's active sessions

---

### 6. questionBank

**Path:** `/questionBank/{questionId}`

**Purpose:** Store reusable questions for faculty.

**Fields:**

```typescript
{
  // Same structure as quiz questions, plus:
  createdBy: string;
  subject: string;
  public: boolean; // Shared with other faculty
  usageCount: number;
  lastUsed: Timestamp | null;

  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

---

### 7. notifications

**Path:** `/notifications/{notificationId}`

**Purpose:** User notifications and alerts.

**Fields:**

```typescript
{
  recipientId: string;
  type: 'new_quiz' | 'quiz_result' | 'quiz_reminder' | 'quiz_graded' | 'account_status' | 'announcement' | 'faculty_registration';

  title: string;
  message: string;

  data: {
    [key: string]: any;           // Context-specific data
  };

  read: boolean;
  readAt: Timestamp | null;

  createdAt: Timestamp;
}
```

**Indexes:**

- `recipientId` + `createdAt` (DESC) - user notifications
- `recipientId` + `read` + `createdAt` (DESC) - unread notifications

---

### 8. institutions

**Path:** `/institutions/{institutionId}`

**Purpose:** Educational institution details.

**Fields:**

```typescript
{
  name: string;
  code: string;                   // Unique institution code
  address: string;
  departments: string[];

  status: 'active' | 'inactive';

  createdBy: string;              // Admin UID
  createdAt: Timestamp;
  updatedAt: Timestamp;

  stats: {
    totalFaculty: number;
    totalStudents: number;
    totalQuizzes: number;
  };
}
```

---

### 9. announcements

**Path:** `/announcements/{announcementId}`

**Purpose:** System-wide announcements from admin.

**Fields:**

```typescript
{
  title: string;
  message: string;

  createdBy: string; // Admin UID
  targetRole: "all" | "student" | "faculty";
  targetInstitution: string | "all";

  status: "active" | "archived";

  createdAt: Timestamp;
}
```

---

### 10. adminLogs

**Path:** `/adminLogs/{logId}`

**Purpose:** Track administrative actions.

**Fields:**

```typescript
{
  action: "suspend_user" |
    "approve_faculty" |
    "create_institution" |
    "delete_user" |
    "broadcast_announcement";
  performedBy: string; // Admin UID
  targetUser: string | null;
  reason: string | null;

  timestamp: Timestamp;
}
```

**Indexes:**

- `timestamp` (DESC) - recent activity

---

### 11. proctoringSnapshots

**Path:** `/proctoringSnapshots/{snapshotId}`

**Purpose:** Store proctoring data for anti-cheating.

**Fields:**

```typescript
{
  sessionId: string;
  studentId: string;

  timestamp: number;
  faceDetected: boolean;
  faceCount: number | null;

  createdAt: Timestamp;
}
```

---

### 12. rateLimits

**Path:** `/rateLimits/{limitId}`

**Purpose:** Track API rate limiting (internal use).

**Fields:**

```typescript
{
  requestCount: number;
  windowStart: Timestamp;
}
```

---

## 🔗 Relationships

```
users
  └── creates → quizzes
  └── submits → submissions
  └── receives → notifications

quizzes
  ├── has many → questions (subcollection)
  └── has many → submissions

submissions
  ├── belongs to → quiz
  ├── belongs to → student (user)
  └── references → quizSession

quizSessions
  ├── belongs to → quiz
  └── belongs to → student (user)

questionBank
  └── created by → faculty (user)

institutions
  └── has many → users (via profile.institution)
```

---

## 📈 Compound Indexes

Required for optimal query performance (defined in `firestore.indexes.json`):

1. `quizzes`: `createdBy` + `createdAt` DESC
2. `quizzes`: `isPublished` + `scheduledStartTime`
3. `quizzes`: `status` + `scheduledStartTime`
4. `submissions`: `quizId` + `score` DESC
5. `submissions`: `studentId` + `submittedAt` DESC
6. `submissions`: `createdBy` + `submittedAt` DESC
7. `users`: `role` + `stats.totalPoints` DESC
8. `users`: `role` + `status`
9. `notifications`: `recipientId` + `createdAt` DESC
10. `notifications`: `recipientId` + `read` + `createdAt` DESC

---

## 🔒 Security

All collections are protected by Firestore Security Rules (`firestore.rules`):

- **users**: Users can read/update own profile; admins have full access
- **quizzes**: Published quizzes are public; creators can edit
- **submissions**: Students see own submissions; faculty see their quiz submissions
- **notifications**: Users see only their notifications
- **adminLogs**: Admin-only access

---

## 💾 Data Retention

- **quizSessions**: Auto-deleted after 30 days (via scheduler)
- **rateLimits**: Auto-cleaned based on window expiration
- **proctoringSnapshots**: Retained as per institution policy
- **adminLogs**: Permanent retention for audit trail
