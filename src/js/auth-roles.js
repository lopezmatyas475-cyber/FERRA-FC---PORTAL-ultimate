// js/auth-roles.js
import { auth, db } from "./firebase-config.js";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Normaliza el correo siempre a minúsculas para coincidir con el ID del documento en /users
export function normalizeEmail(email) {
  return (email || "").trim().toLowerCase();
}

// Inicia sesión con correo y contraseña
export async function loginUser(email, password) {
  const cleanEmail = normalizeEmail(email);
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  return await resolveUserSession(cred.user);
}

// Registra un usuario nuevo (profe o familia) y lo deja en estado "pending"
export async function registerUserWithRole(email, password, selectedRole) {
  const cleanEmail = normalizeEmail(email);
  const role = selectedRole === "profe" ? "profe" : "familia";

  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  const userRef = doc(db, "users", cleanEmail);
  const existing = await getDoc(userRef);

  // Si ya existe (por ejemplo, un master_admin creado en Firestore), no pisa su rol ni estado
  if (!existing.exists()) {
    await setDoc(userRef, {
      email: cleanEmail,
      role: role,
      status: "pending",
      createdAt: serverTimestamp()
    });
  }

  return await resolveUserSession(cred.user);
}

// Consulta el documento del usuario en /users para saber su rol y estado
export async function resolveUserSession(firebaseUser) {
  if (!firebaseUser || !firebaseUser.email) {
    return { loggedIn: false, user: null };
  }

  const cleanEmail = normalizeEmail(firebaseUser.email);
  const userRef = doc(db, "users", cleanEmail);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    return {
      loggedIn: true,
      email: cleanEmail,
      role: "familia",
      status: "pending",
      isMasterAdmin: false,
      canEdit: false
    };
  }

  const data = snap.data();
  const role = data.role || "familia";
  const status = data.status || "pending";
  const isMasterAdmin = role === "master_admin" && status === "approved";

  return {
    loggedIn: true,
    email: cleanEmail,
    role: role,
    status: status,
    isMasterAdmin: isMasterAdmin,
    canEdit: isMasterAdmin
  };
}

// Lista todos los usuarios para el panel de Control Maestro
export async function listAllUsers() {
  const querySnapshot = await getDocs(collection(db, "users"));
  const list = [];
  querySnapshot.forEach((docSnap) => {
    list.push({
      id: docSnap.id,
      ...docSnap.data()
    });
  });
  return list;
}

// Aprueba o rechaza a un usuario (solo desde sesión de Control Maestro)
export async function setUserApprovalStatus(targetEmail, newStatus) {
  const cleanEmail = normalizeEmail(targetEmail);
  const userRef = doc(db, "users", cleanEmail);
  await updateDoc(userRef, {
    status: newStatus, // "approved" o "rejected"
    updatedAt: serverTimestamp()
  });
}

export async function logoutUser() {
  await signOut(auth);
}

export function watchAuthState(callback) {
  return onAuthStateChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      callback({ loggedIn: false, user: null });
      return;
    }
    const sessionData = await resolveUserSession(firebaseUser);
    callback(sessionData);
  });
}
