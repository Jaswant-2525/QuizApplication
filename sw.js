/**
 * ========================================
 * SERVICE WORKER - PWA Support
 * ========================================
 * 
 * Provides offline functionality and caching
 */

const CACHE_NAME = 'quizmaster-v1.0.0';
const RUNTIME_CACHE = 'quizmaster-runtime';

// Assets to cache on install
const PRECACHE_ASSETS = [
    '/',
    '/home.html',
    '/login.html',
    '/signup.html',
    '/dashboard.html',
    '/home.css',
    '/auth.css',
    '/js/firebase-config.js',
    '/js/auth.js',
    '/js/app.js',
    '/manifest.json'
];

// Install event - cache precache assets
self.addEventListener('install', (event) => {
    console.log('[SW] Installing service worker...');
    
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('[SW] Precaching app shell');
                return cache.addAll(PRECACHE_ASSETS);
            })
            .then(() => self.skipWaiting())
    );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
    console.log('[SW] Activating service worker...');
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames
                        .filter((cacheName) => {
                            return cacheName !== CACHE_NAME && cacheName !== RUNTIME_CACHE;
                        })
                        .map((cacheName) => {
                            console.log('[SW] Deleting old cache:', cacheName);
                            return caches.delete(cacheName);
                        })
                );
            })
            .then(() => self.clients.claim())
    );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
    // Skip cross-origin requests
    if (!event.request.url.startsWith(self.location.origin)) {
        return;
    }

    // Skip Firebase API calls (always fetch fresh)
    if (event.request.url.includes('firebaseio.com') || 
        event.request.url.includes('googleapis.com')) {
        return;
    }

    event.respondWith(
        caches.match(event.request)
            .then((cachedResponse) => {
                if (cachedResponse) {
                    console.log('[SW] Serving from cache:', event.request.url);
                    return cachedResponse;
                }

                return fetch(event.request)
                    .then((networkResponse) => {
                        // Cache successful GET requests
                        if (event.request.method === 'GET' && networkResponse.ok) {
                            return caches.open(RUNTIME_CACHE)
                                .then((cache) => {
                                    cache.put(event.request, networkResponse.clone());
                                    return networkResponse;
                                });
                        }
                        return networkResponse;
                    })
                    .catch((error) => {
                        console.error('[SW] Fetch failed:', error);
                        
                        // Return offline page for navigation requests
                        if (event.request.mode === 'navigate') {
                            return caches.match('/offline.html');
                        }
                        
                        throw error;
                    });
            })
    );
});

// Background sync for quiz submissions
self.addEventListener('sync', (event) => {
    console.log('[SW] Background sync:', event.tag);
    
    if (event.tag === 'sync-quiz-submission') {
        event.waitUntil(syncQuizSubmissions());
    }
});

// Push notifications
self.addEventListener('push', (event) => {
    console.log('[SW] Push notification received');
    
    const data = event.data ? event.data.json() : {};
    const title = data.title || 'QuizMaster';
    const options = {
        body: data.message || 'You have a new notification',
        icon: '/assets/icon-192x192.png',
        badge: '/assets/badge-72x72.png',
        data: data.data || {},
        actions: [
            { action: 'view', title: 'View' },
            { action: 'dismiss', title: 'Dismiss' }
        ]
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

// Notification click
self.addEventListener('notificationclick', (event) => {
    console.log('[SW] Notification clicked:', event.action);
    
    event.notification.close();

    if (event.action === 'view') {
        const urlToOpen = event.notification.data.url || '/dashboard.html';
        
        event.waitUntil(
            clients.matchAll({ type: 'window', includeUncontrolled: true })
                .then((clientList) => {
                    // Check if there's already a window open
                    for (const client of clientList) {
                        if (client.url === urlToOpen && 'focus' in client) {
                            return client.focus();
                        }
                    }
                    // Open new window if none found
                    if (clients.openWindow) {
                        return clients.openWindow(urlToOpen);
                    }
                })
        );
    }
});

// Helper: Sync quiz submissions from IndexedDB
async function syncQuizSubmissions() {
    try {
        // Open IndexedDB
        const db = await openIndexedDB();
        const submissions = await getPendingSubmissions(db);

        console.log('[SW] Syncing', submissions.length, 'quiz submissions');

        for (const submission of submissions) {
            try {
                // Send to Firebase
                await fetch('/api/submissions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(submission)
                });

                // Remove from IndexedDB after successful sync
                await removeSubmission(db, submission.id);
                console.log('[SW] Synced submission:', submission.id);
            } catch (error) {
                console.error('[SW] Failed to sync submission:', error);
            }
        }
    } catch (error) {
        console.error('[SW] Background sync failed:', error);
        throw error;
    }
}

// IndexedDB helpers
function openIndexedDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('QuizMasterDB', 1);
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('pendingSubmissions')) {
                db.createObjectStore('pendingSubmissions', { keyPath: 'id' });
            }
        };
    });
}

function getPendingSubmissions(db) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(['pendingSubmissions'], 'readonly');
        const store = transaction.objectStore('pendingSubmissions');
        const request = store.getAll();
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
    });
}

function removeSubmission(db, id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(['pendingSubmissions'], 'readwrite');
        const store = transaction.objectStore('pendingSubmissions');
        const request = store.delete(id);
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve();
    });
}

console.log('[SW] Service Worker loaded');
