import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Config pubblica del progetto Firebase (le web API key di Firebase non sono
// segrete: l'accesso ai dati è comunque regolato dalle Firestore Security Rules).
export const firebaseConfig = {
  apiKey: "AIzaSyDhxLxSrmDYJss5_6y-WV-XK_qtPNFkwvQ",
  authDomain: "dash-pds.firebaseapp.com",
  projectId: "dash-pds",
  storageBucket: "dash-pds.firebasestorage.app",
  messagingSenderId: "260385112725",
  appId: "1:260385112725:web:a8e129d469deeaacbf519c",
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const db = getFirestore(app);
