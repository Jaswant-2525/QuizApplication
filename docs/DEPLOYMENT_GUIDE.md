# 🚀 Deployment Guide - QuizMaster

Complete step-by-step guide to deploy QuizMaster to production.

## 📋 Prerequisites

Before deploying, ensure you have:

- ✅ Node.js (v18+) installed
- ✅ Firebase CLI installed globally
- ✅ Firebase project created
- ✅ Domain name (optional but recommended)
- ✅ Email service configured (Gmail/SendGrid)
- ✅ Git repository set up

## 🔧 Pre-Deployment Checklist

### 1. Environment Configuration

Create a `.env` file for local development (DO NOT commit to git):

```bash
# .env
FIREBASE_API_KEY=your_api_key
FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_STORAGE_BUCKET=your_project.appspot.com
FIREBASE_MESSAGING_SENDER_ID=your_sender_id
FIREBASE_APP_ID=your_app_id

EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-specific-password
JWT_SECRET=your-secret-key-here
```

### 2. Update Firebase Configuration

Edit `js/firebase-config.js` with your Firebase project credentials:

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

### 3. Review Code

```bash
# Install dependencies
cd functions
npm install

# Run linter
npm run lint

# Fix lint issues
npm run lint -- --fix
```

## 🎯 Deployment Steps

### Step 1: Initialize Firebase

```bash
# Login to Firebase
firebase login

# Initialize project (if not done)
firebase init

# Select:
# - Firestore
# - Functions
# - Hosting
# - Storage
```

### Step 2: Configure Cloud Functions

Set environment variables for Cloud Functions:

```bash
# Set email configuration
firebase functions:config:set email.user="your-email@gmail.com"
firebase functions:config:set email.password="your-app-password"

# Set JWT secret
firebase functions:config:set jwt.secret="your-very-secret-jwt-key"

# Set admin email
firebase functions:config:set admin.email="admin@yourdomain.com"

# Verify configuration
firebase functions:config:get
```

### Step 3: Deploy Firestore Security Rules

```bash
# Test rules locally (optional)
firebase emulators:start --only firestore

# Deploy security rules
firebase deploy --only firestore:rules

# Deploy indexes
firebase deploy --only firestore:indexes
```

### Step 4: Deploy Storage Rules

```bash
firebase deploy --only storage:rules
```

### Step 5: Deploy Cloud Functions

```bash
# Install function dependencies
cd functions
npm install

# Deploy all functions
firebase deploy --only functions

# OR deploy specific functions
firebase deploy --only functions:auth
firebase deploy --only functions:quiz
firebase deploy --only functions:submission
```

### Step 6: Deploy Hosting

```bash
# Deploy web app
firebase deploy --only hosting

# OR deploy everything at once
firebase deploy
```

### Step 7: Set Up Custom Domain (Optional)

```bash
# Add custom domain
firebase hosting:channel:deploy production

# Follow instructions in Firebase Console:
# 1. Go to Hosting > Add custom domain
# 2. Add your domain (e.g., quizmaster.com)
# 3. Verify ownership
# 4. Update DNS records
```

## 🔐 Post-Deployment Configuration

### 1. Create Admin User

After deployment, create the first admin user:

```javascript
// Using Firebase Console or CLI
// Go to Authentication > Users > Add User

// Then in Firestore, create user document:
// Collection: users
// Document ID: [user-uid]
{
  uid: "[user-uid]",
  email: "admin@yourdomain.com",
  displayName: "Admin",
  role: "admin",
  status: "active",
  createdAt: [current-timestamp],
  stats: {
    totalQuizzes: 0
  }
}

// Set custom claims via Functions shell:
firebase functions:shell
> admin.auth().setCustomUserClaims('[user-uid]', {role: 'admin', status: 'active'})
```

### 2. Configure Email Service

#### Using Gmail:

1. Enable 2-Factor Authentication on your Google account
2. Generate App-Specific Password:
   - Go to Google Account > Security > App passwords
   - Generate new app password
   - Use this password in Firebase config

#### Using SendGrid (Recommended for production):

```bash
npm install --save @sendgrid/mail

# Update functions/utils/emailService.js
firebase functions:config:set sendgrid.apikey="your-sendgrid-api-key"
```

### 3. Enable Firebase Extensions (Optional)

```bash
# Install useful extensions

# Resize images
firebase ext:install storage-resize-images

# Trigger email
firebase ext:install firestore-send-email

# Delete user data
firebase ext:install delete-user-data
```

### 4. Set Up Monitoring

```bash
# Enable Cloud Monitoring
# Go to Firebase Console > Functions > Logs

# Set up alerts
# Go to Cloud Console > Monitoring > Alerting
```

### 5. Configure Backup Strategy

```bash
# Set up automated Firestore backups
# Go to Cloud Console > Firestore > Import/Export

# Create Cloud Storage bucket for backups
gsutil mb gs://quizmaster-backups

# Set up scheduled exports (using Cloud Scheduler)
```

## 📊 Performance Optimization

### 1. Enable CDN

Firebase Hosting automatically uses Google's global CDN. No additional configuration needed.

### 2. Optimize Images

```bash
# Install image optimization extension
firebase ext:install storage-resize-images

# Configure:
# - Max width: 1920px
# - Max height: 1080px
# - Quality: 85%
```

### 3. Enable Caching

Update `firebase.json`:

```json
{
  "hosting": {
    "headers": [
      {
        "source": "**/*.@(jpg|jpeg|gif|png|webp)",
        "headers": [
          {
            "key": "Cache-Control",
            "value": "max-age=31536000"
          }
        ]
      },
      {
        "source": "**/*.@(js|css)",
        "headers": [
          {
            "key": "Cache-Control",
            "value": "max-age=31536000"
          }
        ]
      }
    ]
  }
}
```

### 4. Implement Lazy Loading

Already implemented in the service worker for offline support.

## 🔍 Testing Before Production

### 1. Local Testing

```bash
# Start Firebase emulators
firebase emulators:start

# Test all services locally:
# - Firestore: http://localhost:8080
# - Functions: http://localhost:5001
# - Hosting: http://localhost:5000
# - Auth: Integrated
```

### 2. Staging Deployment

```bash
# Deploy to staging channel
firebase hosting:channel:deploy staging --expires 7d

# Test on staging URL
# https://your-project--staging-xxxxx.web.app
```

### 3. Load Testing

Use Apache Bench or similar tools:

```bash
# Test hosting
ab -n 1000 -c 10 https://your-domain.com/

# Test Cloud Functions
ab -n 100 -c 5 https://your-region-your-project.cloudfunctions.net/functionName
```

## 📈 Monitoring & Analytics

### 1. Firebase Analytics

```javascript
// Add to your HTML pages
<!-- Firebase Analytics -->
<script src="https://www.gstatic.com/firebasejs/10.8.0/firebase-analytics.js"></script>
<script>
  const analytics = firebase.analytics();

  // Track events
  analytics.logEvent('quiz_started', {
    quiz_id: quizId,
    user_role: userRole
  });
</script>
```

### 2. Error Tracking

```bash
# Install Sentry (optional)
npm install @sentry/browser

# Configure in js/app.js
Sentry.init({
  dsn: "your-sentry-dsn",
  environment: "production"
});
```

### 3. Performance Monitoring

Enable in Firebase Console > Performance Monitoring

```javascript
// Add to your pages
import { getPerformance } from "firebase/performance";
const perf = getPerformance(app);
```

## 🔒 Security Hardening

### 1. Enable App Check

```bash
firebase app-check
# Follow prompts to set up reCAPTCHA
```

### 2. Restrict API Keys

In Firebase Console:

- Go to Project Settings > API Keys
- Restrict each API key to specific domains
- Enable Application restrictions

### 3. Review Security Rules

```bash
# Test security rules
firebase emulators:start --only firestore

# Use the Rules Playground in Firebase Console
```

### 4. Enable Audit Logging

Already implemented via `adminLogs` collection.

## 🌍 Multi-Region Deployment

For global users, consider multi-region:

```bash
# Deploy functions to multiple regions
# Update functions/index.js:

exports.europeQuiz = functions.region('europe-west1').https.onCall(...)
exports.asiaQuiz = functions.region('asia-east1').https.onCall(...)
```

## 📱 PWA Deployment

### 1. Update Manifest

Edit `manifest.json` with your branding.

### 2. Test PWA

Use Lighthouse in Chrome DevTools:

- Performance
- Accessibility
- Best Practices
- SEO
- PWA

### 3. Add to Home Screen

Test on mobile devices:

- Android: "Add to Home Screen" prompt
- iOS: Manual add via Safari

## 🔄 CI/CD Pipeline (Optional)

### Using GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Firebase

on:
  push:
    branches:
      - main

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2

      - name: Setup Node.js
        uses: actions/setup-node@v2
        with:
          node-version: "18"

      - name: Install dependencies
        run: |
          cd functions
          npm install

      - name: Run tests
        run: |
          cd functions
          npm test

      - name: Deploy to Firebase
        uses: w9jds/firebase-action@master
        with:
          args: deploy
        env:
          FIREBASE_TOKEN: ${{ secrets.FIREBASE_TOKEN }}
```

### Generate Firebase Token

```bash
firebase login:ci
# Copy the token and add to GitHub Secrets
```

## 🐛 Troubleshooting

### Common Issues

#### 1. Functions Timeout

```javascript
// Increase timeout in functions/index.js
exports.functionName = functions
  .runWith({ timeoutSeconds: 300, memory: '1GB' })
  .https.onCall(...)
```

#### 2. CORS Errors

Already handled in Cloud Functions with `cors` package.

#### 3. Quota Exceeded

- Upgrade to Blaze plan
- Optimize queries
- Implement caching

#### 4. Slow Initial Load

- Enable caching
- Implement code splitting
- Use service worker

## 📞 Support & Maintenance

### Regular Maintenance Tasks

1. **Weekly:**
   - Review error logs
   - Check function performance
   - Monitor costs

2. **Monthly:**
   - Update dependencies
   - Review security rules
   - Analyze usage patterns
   - Database cleanup

3. **Quarterly:**
   - Security audit
   - Performance optimization
   - Backup verification
   - Disaster recovery test

### Rollback Procedure

```bash
# View deployment history
firebase hosting:clone SOURCE_SITE_ID:SOURCE_CHANNEL_ID TARGET_SITE_ID:live

# Rollback to previous version
# Go to Firebase Console > Hosting > Release history
# Click "Rollback" on desired version
```

## ✅ Post-Deployment Checklist

- [ ] All services deployed successfully
- [ ] Admin user created and tested
- [ ] Email notifications working
- [ ] Security rules active
- [ ] Custom domain configured (if applicable)
- [ ] SSL certificate active
- [ ] PWA installable
- [ ] Offline mode working
- [ ] Analytics tracking
- [ ] Monitoring alerts set up
- [ ] Backup strategy implemented
- [ ] Documentation updated
- [ ] Team trained on admin functions

## 🎉 Congratulations!

Your QuizMaster application is now live!

Monitor the Firebase Console regularly and respond to any issues promptly.

---

**Need Help?** Refer to:

- [Firebase Documentation](https://firebase.google.com/docs)
- [Cloud Functions Guide](https://firebase.google.com/docs/functions)
- [Firestore Best Practices](https://firebase.google.com/docs/firestore/best-practices)
