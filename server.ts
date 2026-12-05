import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express, { type Request } from 'express';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import {
  type ArticleDoc,
  type BackendDataStore,
  BackendIamError,
  type BackendStorageStore,
  type ContentAccessDoc,
  createApiApp,
  type ResourceDoc,
  type SiteSettingsDoc,
} from './src/server/app.js';
import {
  type CanonicalEbookRecord,
  isValidGatedObjectPath,
  resolveRuntimeSecrets,
} from './src/server/security.js';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'peculiarcustoms7@gmail.com').toLowerCase();

const secrets = resolveRuntimeSecrets({
  nodeEnv: process.env.NODE_ENV,
  sessionSecret: process.env.SESSION_SECRET,
  contentSealSecret: process.env.CONTENT_SEAL_SECRET,
});

if (secrets.usingDevFallbackSession || secrets.usingDevFallbackSeal) {
  console.warn(
    'Development notice: SESSION_SECRET and/or CONTENT_SEAL_SECRET unset; using ephemeral in-memory keys in non-production mode.'
  );
}

let firebaseProjectId = '';
let firebaseDatabaseId = '';
let firebaseStorageBucket = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    firebaseProjectId = parsed.projectId || '';
    firebaseDatabaseId = parsed.firestoreDatabaseId || '';
    firebaseStorageBucket = parsed.storageBucket || '';
  }
} catch {
  firebaseProjectId = '';
}

let credential: ReturnType<typeof cert> | undefined = undefined;
const credJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON?.trim();
if (credJson) {
  try {
    const parsedCreds = JSON.parse(credJson);
    if (parsedCreds && typeof parsedCreds === 'object' && parsedCreds.private_key && parsedCreds.client_email) {
      if (firebaseProjectId && parsedCreds.project_id && parsedCreds.project_id !== firebaseProjectId) {
        console.error('Error: GOOGLE_APPLICATION_CREDENTIALS_JSON project_id does not match firebase-applet-config.json project ID.');
      } else {
        credential = cert(parsedCreds);
      }
    } else {
      console.error('Error: GOOGLE_APPLICATION_CREDENTIALS_JSON is missing required service-account fields (private_key, client_email).');
    }
  } catch (err) {
    console.error('Error parsing GOOGLE_APPLICATION_CREDENTIALS_JSON:', err instanceof Error ? err.message : String(err));
  }
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({
        ...(credential ? { credential } : {}),
        projectId: firebaseProjectId,
        storageBucket: firebaseStorageBucket || undefined,
      })
  : null;

const adminAuth = adminApp ? getAuth(adminApp) : null;
const adminDb = adminApp
  ? firebaseDatabaseId && firebaseDatabaseId !== '(default)'
    ? getFirestore(adminApp, firebaseDatabaseId)
    : getFirestore(adminApp)
  : null;
const adminStorage = adminApp ? getStorage(adminApp) : null;
const storageBucketName =
  firebaseStorageBucket || (firebaseProjectId ? `${firebaseProjectId}.firebasestorage.app` : '');

function wrapFirebaseAdminError(err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Could not load the default credentials') ||
    msg.includes('7 PERMISSION_DENIED') ||
    msg.includes('403')
  ) {
    throw new BackendIamError(
      'Server-side Firebase Admin access is not authorized yet. Ensure the Firebase project has IAM permissions granted for the backend service account.'
    );
  }
  if (msg.includes('The specified bucket does not exist')) {
    throw new BackendIamError(
      'Firebase Storage bucket has not been initialized yet in Firebase Console for this project.'
    );
  }
  throw err instanceof Error ? err : new Error(msg);
}

async function verifyAdminBearer(req: Request): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ') || !adminAuth) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email_verified || !decoded.email) return null;
    if (decoded.email.toLowerCase() !== ADMIN_EMAIL) return null;
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    return null;
  }
}

const dataStore: BackendDataStore = {
  async getEbookConfig(): Promise<CanonicalEbookRecord | null> {
    if (!adminDb) throw new BackendIamError('Firestore Admin client not initialized.');
    try {
      const snap = await adminDb.collection('ebooks').doc('student-digital-startup-pack').get();
      if (!snap.exists) return null;
      const data = snap.data() as CanonicalEbookRecord;
      if (data.title === 'Student Digital Startup Pack') {
        return { ...data, title: 'Student Digital Starter Pack' };
      }
      return data;
    } catch (err) {
      wrapFirebaseAdminError(err);
    }
  },

  async getResourceById(id: string): Promise<ResourceDoc | null> {
    if (!adminDb) throw new BackendIamError('Firestore Admin client not initialized.');
    try {
      const snap = await adminDb.collection('resources').doc(id).get();
      if (!snap.exists) return null;
      return { id: snap.id, ...(snap.data() as Omit<ResourceDoc, 'id'>) };
    } catch (err) {
      wrapFirebaseAdminError(err);
    }
  },

  async getArticleById(id: string): Promise<ArticleDoc | null> {
    if (!adminDb) throw new BackendIamError('Firestore Admin client not initialized.');
    try {
      const snap = await adminDb.collection('articles').doc(id).get();
      if (!snap.exists) return null;
      return { id: snap.id, ...(snap.data() as Omit<ArticleDoc, 'id'>) };
    } catch (err) {
      wrapFirebaseAdminError(err);
    }
  },

  async getSiteSettings(scope: 'public' | 'private'): Promise<SiteSettingsDoc | null> {
    if (!adminDb) throw new BackendIamError('Firestore Admin client not initialized.');
    try {
      const snap = await adminDb.collection('siteSettings').doc(scope).get();
      return snap.exists ? (snap.data() as SiteSettingsDoc) : null;
    } catch (err) {
      wrapFirebaseAdminError(err);
    }
  },

  async getContentAccess(tokenHash: string): Promise<ContentAccessDoc | null> {
    if (!adminDb) throw new BackendIamError('Firestore Admin client not initialized.');
    try {
      const snap = await adminDb.collection('contentAccess').doc(tokenHash).get();
      return snap.exists ? (snap.data() as ContentAccessDoc) : null;
    } catch (err) {
      wrapFirebaseAdminError(err);
    }
  },

  async createContentAccess(entry: ContentAccessDoc): Promise<void> {
    if (!adminDb) throw new BackendIamError('Firestore Admin client not initialized.');
    try {
      await adminDb.collection('contentAccess').doc(entry.tokenHash).set({
        tokenHash: entry.tokenHash.slice(0, 128),
        email: entry.email.slice(0, 200),
        expiresAtMs: entry.expiresAtMs,
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch (err) {
      wrapFirebaseAdminError(err);
    }
  },

  async createLead(lead): Promise<string> {
    if (!adminDb) throw new BackendIamError('Firestore Admin client not initialized.');
    try {
      const ref = adminDb.collection('leads').doc();
      await ref.set({
        name: lead.name.slice(0, 120),
        email: lead.email.slice(0, 200),
        source: lead.source,
        interestCategory: lead.interestCategory.slice(0, 80),
        campaign: lead.campaign.slice(0, 120),
        utmSource: lead.utmSource.slice(0, 80),
        utmMedium: lead.utmMedium.slice(0, 80),
        utmCampaign: lead.utmCampaign.slice(0, 120),
        newsletterConsent: Boolean(lead.newsletterConsent),
        consentTimestamp: lead.consentTimestamp.slice(0, 60),
        deliveryStatus: lead.deliveryStatus,
        createdAt: FieldValue.serverTimestamp(),
      });
      return ref.id;
    } catch (err) {
      wrapFirebaseAdminError(err);
    }
  },

  async createEmailDelivery(entry): Promise<void> {
    if (!adminDb) throw new BackendIamError('Firestore Admin client not initialized.');
    try {
      await adminDb.collection('emailDeliveries').doc().set({
        recipientEmail: entry.recipientEmail.slice(0, 200),
        templateType: entry.templateType.slice(0, 80),
        provider: entry.provider.slice(0, 60),
        status: entry.status,
        detail: entry.detail.slice(0, 500),
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch (err) {
      wrapFirebaseAdminError(err);
    }
  },
};

const storageStore: BackendStorageStore = {
  async readFile(objectPath: string): Promise<{ buffer: Buffer; contentType?: string } | null> {
    if (!adminStorage || !storageBucketName) {
      throw new BackendIamError('Firebase Storage Admin client not initialized.');
    }
    if (!isValidGatedObjectPath(objectPath)) {
      return null;
    }
    try {
      const file = adminStorage.bucket(storageBucketName).file(objectPath);
      const [exists] = await file.exists();
      if (!exists) return null;
      const [metadata] = await file.getMetadata();
      const [buffer] = await file.download();
      return {
        buffer,
        contentType: metadata.contentType,
      };
    } catch (err) {
      wrapFirebaseAdminError(err);
    }
  },
};

const app = createApiApp({
  secrets,
  adminEmail: ADMIN_EMAIL,
  verifyAdminBearer,
  dataStore,
  storageStore,
});

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

async function startServer() {
  app.use('/private_assets', (_req, res) => {
    res.status(404).end();
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
