import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/firebase';

export interface ReviewItem {
  id: string;
  name: string;
  city: string;
  fragrance?: string;
  rating: number;
  text: string;
  avatar?: string | null;
  createdAt?: unknown;
}

const COLLECTION_NAME = 'feedbacks';

function sanitizeFeedbackPayload(
  data: Omit<ReviewItem, 'id' | 'createdAt'>
): Record<string, unknown> {
  const rawAvatar =
    typeof data.avatar === 'string' && !data.avatar.startsWith('data:') && data.avatar.trim()
      ? data.avatar.trim()
      : null;

  const entries: [string, unknown][] = [
    ['name', data.name.trim()],
    ['city', data.city.trim() || 'Colombo'],
    ['fragrance', (data.fragrance ?? '').trim() || 'RIOX Extrait'],
    ['rating', Number(data.rating)],
    ['text', data.text.trim()],
    ['avatar', rawAvatar],
  ];

  return Object.fromEntries(entries.filter(([, value]) => value !== undefined));
}

export function subscribeToFeedbacks(
  onUpdate: (items: ReviewItem[]) => void
): () => void {
  if (!db) return () => {};

  const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: ReviewItem[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReviewItem, 'id'>),
      }));
      onUpdate(list);
    },
    (err) => {
      console.error('Firestore feedback listener error:', err);
    }
  );
}

export async function createFeedback(
  data: Omit<ReviewItem, 'id' | 'createdAt'>
): Promise<void> {
  if (!db) throw new Error('Firestore db is not initialized');
  await addDoc(collection(db, COLLECTION_NAME), {
    ...sanitizeFeedbackPayload(data),
    createdAt: serverTimestamp(),
  });
}

export async function editFeedback(
  id: string,
  data: Omit<ReviewItem, 'id' | 'createdAt'>
): Promise<void> {
  if (!db) throw new Error('Firestore db is not initialized');
  await updateDoc(doc(db, COLLECTION_NAME, id), {
    ...sanitizeFeedbackPayload(data),
  });
}

export async function removeFeedback(id: string): Promise<void> {
  if (!db) throw new Error('Firestore db is not initialized');
  await deleteDoc(doc(db, COLLECTION_NAME, id));
}