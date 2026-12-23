import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AppSettings,
  AthleteProfile,
  ChatMessage,
  CoachMemoryItem,
  MonthlyUsageSummary,
} from '../types';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface RiderCloudState {
  ownerId: string;
  settings: AppSettings;
  profile: AthleteProfile;
  memories: CoachMemoryItem[];
  chat: ChatMessage[];
  monthlyUsage: MonthlyUsageSummary;
  updatedAt: string;
}

export function getStandaloneUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export async function signInWithGoogle(): Promise<User | null> {
  // Normalize 127.0.0.1 -> localhost for Firebase Auth authorized domains
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return null;
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function readRiderCloudState(uid: string): Promise<RiderCloudState | null> {
  const path = `riderStates/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'riderStates', uid));
    if (!snap.exists()) return null;
    return snap.data() as RiderCloudState;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function writeRiderCloudState(
  uid: string,
  payload: Omit<RiderCloudState, 'ownerId' | 'updatedAt'>,
): Promise<void> {
  const path = `riderStates/${uid}`;
  const docData: RiderCloudState = {
    ownerId: uid,
    settings: payload.settings,
    profile: payload.profile,
    memories: payload.memories.slice(0, 100),
    chat: payload.chat.slice(-50),
    monthlyUsage: payload.monthlyUsage,
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'riderStates', uid), docData, { merge: false });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeRiderCloudState(
  uid: string,
  onData: (state: RiderCloudState | null) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = `riderStates/${uid}`;
  return onSnapshot(
    doc(db, 'riderStates', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as RiderCloudState) : null);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}
