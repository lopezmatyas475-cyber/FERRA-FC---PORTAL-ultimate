import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

export function createFerraAuthHelper(fbApp, db) {
  const auth = getAuth(fbApp);

  async function sincronizarRolUsuario(user, claveProfeIngresada = "") {
    if (!user || !user.uid) return "familia";

    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    if (snap.exists() && snap.data()?.role) {
      return snap.data().role;
    }

    const claveProfeConfigurada =
      (typeof import.meta !== "undefined" && import.meta.env?.VITE_CLAVE_PROFE) ||
      (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_CLAVE_PROFE) ||
      "";

    const rolInicial =
      claveProfeIngresada.trim() !== "" &&
      claveProfeConfigurada !== "" &&
      claveProfeIngresada.trim() === claveProfeConfigurada
        ? "profe"
        : "familia";

    await setDoc(
      userRef,
      {
        email: user.email || "",
        role: rolInicial,
        creadoEn: serverTimestamp()
      },
      { merge: true }
    );

    return rolInicial;
  }

  async function loginConCorreo(email, password, claveProfe = "") {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const rol = await sincronizarRolUsuario(cred.user, claveProfe);
    return { user: cred.user, rol };
  }

  async function registroConCorreo(email, password, claveProfe = "") {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const rol = await sincronizarRolUsuario(cred.user, claveProfe);
    return { user: cred.user, rol };
  }

  async function cerrarSesion() {
    await signOut(auth);
  }

  function observarSesion(callback) {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        callback(null, null);
        return;
      }
      const rol = await sincronizarRolUsuario(user);
      callback(user, rol);
    });
  }

  return {
    auth,
    sincronizarRolUsuario,
    loginConCorreo,
    registroConCorreo,
    cerrarSesion,
    observarSesion
  };
}
