// js/firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDvNQv2BoU29vR9B9RpgS5mWD6sbxnKECE",
  authDomain: "portal-ferra-fc.firebaseapp.com",
  projectId: "portal-ferra-fc",
  storageBucket: "portal-ferra-fc.firebasestorage.app",
  messagingSenderId: "1050341808318",
  appId: "1:1050341808318:web:69ea0d88fabd5b26d1e6ef",
  measurementId: "G-0408HMJ32F"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
