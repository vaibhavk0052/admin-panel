import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAnalytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: "AIzaSyDkGq0o75ClXLciAdprgvKU-wy8eMGV9ws",
  authDomain: "products-6ee7b.firebaseapp.com",
  projectId: "products-6ee7b",
  storageBucket: "products-6ee7b.firebasestorage.app",
  messagingSenderId: "248505137836",
  appId: "1:248505137836:web:cc0782621618cb721b7d09",
  measurementId: "G-DJCERMSTWE"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const analytics = getAnalytics(app);

