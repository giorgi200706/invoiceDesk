import type { FirebaseOptions } from "firebase/app";

/**
 * Web config of the Firebase project (Project settings → Your apps). Public by design: it only names the project;
 * access is controlled by Firebase's authorized domains and security rules. null = no accounts, the sign-in button is hidden.
 */
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: "AIzaSyDj07R_2p9-LShobR1pZCKhFSl3jF6FboY",
  authDomain: "invoicedesk-4a226.firebaseapp.com",
  projectId: "invoicedesk-4a226",
  storageBucket: "invoicedesk-4a226.firebasestorage.app",
  messagingSenderId: "637274646672",
  appId: "1:637274646672:web:520057aaf0fd2c20615015",
};
