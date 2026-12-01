import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyD5Fm8EZnAseVjXY6l3afAP7fxsWtLapdQ",
  authDomain: "panel-barberia-iti621.firebaseapp.com",
  projectId: "panel-barberia-iti621",
  storageBucket: "panel-barberia-iti621.firebasestorage.app",
  messagingSenderId: "998820565582",
  appId: "1:998820565582:web:53af98ff2a224e52ace91f",
  measurementId: "G-1S0SWVSR9W"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const storage = getStorage(app);