import { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../lib/firebase';

const AuthContext = createContext(null);
const DEMO_USER_KEY = 'nagarseva_demo_user_v1';

export const DEMO_CITIZEN_PROFILE = {
  uid: 'demo-citizen-kol-01',
  name: 'Ananya Sen',
  email: 'ananya.sen@citizen.in',
  role: 'citizen',
  city: 'Kolkata',
  ward: 'KMC Ward 63',
};

export const DEMO_OFFICER_PROFILE = {
  uid: 'demo-officer-hal-01',
  name: 'Debashish Mondal',
  email: 'officer.haldia@wb.gov.in',
  role: 'officer',
  city: 'Haldia',
  ward: 'Haldia Municipality · Ward 14',
};

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isFirebaseConfigured && auth && db) {
      const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
        if (!firebaseUser) {
          // Check if a demo session is active even when Firebase is configured
          const savedDemo = localStorage.getItem(DEMO_USER_KEY);
          setCurrentUser(savedDemo ? JSON.parse(savedDemo) : null);
          setLoading(false);
          return;
        }

        try {
          const userSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userSnap.exists() && userSnap.data().city && userSnap.data().ward) {
            setCurrentUser({ uid: firebaseUser.uid, ...userSnap.data() });
          } else {
            // Incomplete Google onboarding or missing profile
            setCurrentUser(null);
          }
        } catch (err) {
          console.error('Failed to load user profile:', err);
          setCurrentUser(null);
        } finally {
          setLoading(false);
        }
      });
      return () => unsub();
    }

    // Demo Mode initialization
    try {
      const raw = localStorage.getItem(DEMO_USER_KEY);
      if (raw) setCurrentUser(JSON.parse(raw));
    } catch {
      // ignore
    }
    setLoading(false);
  }, []);

  const registerCitizen = async ({ name, email, password, city, ward }) => {
    if (isFirebaseConfigured && auth && db) {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const profile = {
        uid: cred.user.uid,
        name: name.trim(),
        email: email.trim(),
        role: 'citizen',
        city: city || 'Kolkata',
        ward: ward?.trim() || `${city || 'Kolkata'} Ward`,
        createdAt: Date.now(),
      };
      await setDoc(doc(db, 'users', cred.user.uid), profile);
      setCurrentUser(profile);
      return profile;
    }

    const profile = {
      uid: `citizen-${Date.now().toString(36)}`,
      name: name.trim(),
      email: email.trim(),
      role: 'citizen',
      city: city || 'Kolkata',
      ward: ward?.trim() || `${city || 'Kolkata'} Ward`,
      createdAt: Date.now(),
    };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(profile));
    setCurrentUser(profile);
    return profile;
  };

  const loginCitizen = async ({ email, password }) => {
    if (isFirebaseConfigured && auth && db) {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      const profile = snap.exists()
        ? { uid: cred.user.uid, ...snap.data() }
        : { uid: cred.user.uid, email, name: 'Citizen', role: 'citizen', city: 'Kolkata', ward: 'Ward 1' };

      if (profile.role !== 'citizen') {
        await signOut(auth);
        throw new Error('This account is registered as a Ward Officer. Please use /officer-login.');
      }
      setCurrentUser(profile);
      return profile;
    }

    const profile = {
      ...DEMO_CITIZEN_PROFILE,
      email: email.trim() || DEMO_CITIZEN_PROFILE.email,
      name: email.split('@')[0] || DEMO_CITIZEN_PROFILE.name,
    };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(profile));
    setCurrentUser(profile);
    return profile;
  };

  const loginOfficer = async ({ email, password, city, ward }) => {
    if (isFirebaseConfigured && auth && db) {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      if (!snap.exists() || snap.data().role !== 'officer') {
        await signOut(auth);
        throw new Error('Access Denied: This account does not have Municipal Ward Officer privileges.');
      }
      const profile = { uid: cred.user.uid, ...snap.data() };
      setCurrentUser(profile);
      return profile;
    }

    const profile = {
      ...DEMO_OFFICER_PROFILE,
      email: email.trim() || DEMO_OFFICER_PROFILE.email,
      city: city || DEMO_OFFICER_PROFILE.city,
      ward: ward || DEMO_OFFICER_PROFILE.ward,
    };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(profile));
    setCurrentUser(profile);
    return profile;
  };

  const demoCitizenLogin = async () => {
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(DEMO_CITIZEN_PROFILE));
    setCurrentUser(DEMO_CITIZEN_PROFILE);
    return DEMO_CITIZEN_PROFILE;
  };

  const demoOfficerLogin = async () => {
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(DEMO_OFFICER_PROFILE));
    setCurrentUser(DEMO_OFFICER_PROFILE);
    return DEMO_OFFICER_PROFILE;
  };

  const loginWithGoogle = async () => {
    if (!isFirebaseConfigured || !auth || !db || !googleProvider) {
      throw new Error('Firebase Google Authentication is not configured.');
    }

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const snap = await getDoc(doc(db, 'users', cred.user.uid));

      if (snap.exists()) {
        const data = snap.data();
        if (data.role === 'officer') {
          await signOut(auth);
          throw new Error('This account is registered as a Ward Officer. Please use /officer-login.');
        }
        if (data.city && data.ward) {
          const profile = { uid: cred.user.uid, ...data };
          setCurrentUser(profile);
          return { needsOnboarding: false, profile };
        }
      }

      return {
        needsOnboarding: true,
        firebaseUser: {
          uid: cred.user.uid,
          email: cred.user.email || '',
          displayName: cred.user.displayName || 'Citizen',
        },
      };
    } catch (err) {
      if (err?.code === 'auth/unauthorized-domain') {
        throw new Error(
          'This domain is not authorized for Google Sign-In. Please verify "localhost" (and your deployed domain) under Firebase Console → Authentication → Settings → Authorized domains.'
        );
      }
      throw err;
    }
  };

  const completeGoogleOnboarding = async ({ uid, name, email, city, ward }) => {
    const profile = {
      uid,
      name: (name || 'Citizen').trim(),
      email: (email || '').trim(),
      role: 'citizen',
      city: city || 'Kolkata',
      ward: ward?.trim() || `${city || 'Kolkata'} Ward 1`,
      createdAt: Date.now(),
    };

    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'users', uid), profile, { merge: true });
    }
    setCurrentUser(profile);
    return profile;
  };

  const logout = async () => {
    localStorage.removeItem(DEMO_USER_KEY);
    if (isFirebaseConfigured && auth && auth.currentUser) {
      await signOut(auth);
    }
    setCurrentUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loading,
        registerCitizen,
        loginCitizen,
        loginOfficer,
        loginWithGoogle,
        completeGoogleOnboarding,
        demoCitizenLogin,
        demoOfficerLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
