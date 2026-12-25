import { isFirebaseConfigured, db, storage, auth } from '@/firebase';
import type { Perfume, Order, UserProfile, Region } from '@/types';
import { SEED_PERFUMES } from '@/data/seedData';
import {
  collection,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

const LOCAL_PRODUCTS = 'riox_products_local';
const LOCAL_ORDERS = 'riox_orders_local';
const LOCAL_SUBSCRIBERS = 'riox_subscribers_local';
const LOCAL_INQUIRIES = 'riox_inquiries_local';
const LOCAL_USERS = 'riox_users_local';

export interface OrderItemSnapshot {
  perfumeId: string;
  nameSnapshot: string;
  sizeSnapshot?: string;
  qtySnapshot: number;
  unitPriceSnapshot: number;
  lineTotalSnapshot: number;
  currencySnapshot: 'AED' | 'LKR';
}

export async function uploadImage(
  file: File,
  folder: 'products' | 'feedbacks' = 'products',
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.');
  }

  const cloud = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined;
  const preset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined;

  if (cloud && preset) {
    const form = new FormData();
    form.append('file', file);
    form.append('upload_preset', preset);
    form.append('folder', `riox-parfumerie/${folder}`);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) throw new Error(`Cloudinary upload failed (${res.status})`);
    const data = (await res.json()) as { secure_url?: string };
    if (!data.secure_url) throw new Error('Cloudinary did not return a secure_url.');
    return data.secure_url;
  }

  if (isFirebaseConfigured && storage) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const storagePath = `${folder}/${uid()}.${ext || 'jpg'}`;
    const fileRef = ref(storage, storagePath);
    await uploadBytes(fileRef, file, { contentType: file.type });
    return await getDownloadURL(fileRef);
  }

  throw new Error('Image storage is not configured (set Cloudinary env vars or enable Firebase Storage).');
}

const readLocal = <T>(key: string): T[] => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '[]') as T[];
  } catch {
    return [];
  }
};

const writeLocal = <T>(key: string, rows: T[]) =>
  localStorage.setItem(key, JSON.stringify(rows));

const stripUndefined = <T extends Record<string, unknown>>(obj: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined),
  ) as Partial<T>;

export const uid = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/* ─────────────── Users Collection (users/{uid}) ─────────────── */

export async function upsertUserProfile(
  uidValue: string,
  profile: Partial<Omit<UserProfile, 'uid'>>,
  options?: { isNewAccount?: boolean },
): Promise<void> {
  const cleanUid = uidValue.trim();
  if (!cleanUid) return;
  const cleanEmail = profile.email?.trim().toLowerCase();

  if (isFirebaseConfigured && db) {
    const userRef = doc(db, 'users', cleanUid);
    const existingSnap = await getDoc(userRef).catch(() => null);
    const payload: Record<string, unknown> = stripUndefined({
      uid: cleanUid,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      name: profile.name?.trim(),
      phone: profile.phone?.trim(),
      defaultRegion: profile.defaultRegion,
      defaultEmirateOrDistrict: profile.defaultEmirateOrDistrict,
      defaultAddressLine: profile.defaultAddressLine?.trim(),
      lastOrderId: profile.lastOrderId,
      lastPaidOrderId: profile.lastPaidOrderId,
      ordersCount: profile.ordersCount,
      updatedAt: serverTimestamp(),
      ...(existingSnap?.exists() ? {} : { createdAt: serverTimestamp() }),
    });

    await setDoc(userRef, payload, { merge: true });

    if (options?.isNewAccount && cleanEmail) {
      const apiBase = ((import.meta.env.VITE_PAYMENT_API_BASE as string | undefined) ?? '').replace(/\/+$/, '');
      if (apiBase) {
        fetch(`${apiBase}/api/send-welcome-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, name: profile.name?.trim() || '' }),
        }).catch(() => {});
      }
    }
    return;
  }

  const rows = readLocal<UserProfile>(LOCAL_USERS);
  const idx = rows.findIndex((r) => r.uid === cleanUid);
  const nextRow: UserProfile = {
    ...(idx >= 0 ? rows[idx] : { uid: cleanUid, email: cleanEmail ?? '' }),
    ...stripUndefined(profile),
    uid: cleanUid,
    ...(cleanEmail ? { email: cleanEmail } : {}),
    updatedAt: Date.now(),
  };
  if (idx >= 0) {
    rows[idx] = nextRow;
    writeLocal(LOCAL_USERS, rows);
  } else {
    writeLocal(LOCAL_USERS, [nextRow, ...rows]);
  }
}

export async function getUserProfile(uidValue: string): Promise<UserProfile | null> {
  const cleanUid = uidValue.trim();
  if (!cleanUid) return null;

  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'users', cleanUid));
    if (!snap.exists()) return null;
    return { uid: snap.id, ...(snap.data() as Omit<UserProfile, 'uid'>) };
  }

  return readLocal<UserProfile>(LOCAL_USERS).find((u) => u.uid === cleanUid) ?? null;
}

export async function getUserOrders(uidValue: string, email?: string): Promise<Order[]> {
  const cleanUid = uidValue.trim();
  const cleanEmail = email?.trim().toLowerCase();

  if (isFirebaseConfigured && db) {
    const map = new Map<string, Order>();

    if (cleanUid) {
      const byUidSnap = await getDocs(
        query(collection(db, 'orders'), where('userId', '==', cleanUid)),
      );
      for (const d of byUidSnap.docs) {
        const data = d.data() as Omit<Order, 'id'> & { orderRef?: string; isDeleted?: boolean };
        if (data.isDeleted !== true) {
          map.set(d.id, { ...data, id: data.orderRef ?? d.id } as Order);
        }
      }
    }

    if (cleanEmail) {
      const byEmailSnap = await getDocs(
        query(collection(db, 'orders'), where('email', '==', cleanEmail)),
      );
      for (const d of byEmailSnap.docs) {
        const data = d.data() as Omit<Order, 'id'> & { orderRef?: string; isDeleted?: boolean };
        if (data.isDeleted !== true && !map.has(d.id)) {
          map.set(d.id, { ...data, id: data.orderRef ?? d.id } as Order);
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => Number(b.createdAt ?? 0) - Number(a.createdAt ?? 0));
  }

  return readLocal<Order & { isDeleted?: boolean }>(LOCAL_ORDERS).filter(
    (o) =>
      o.isDeleted !== true &&
      ((cleanUid && o.userId === cleanUid) ||
        (cleanEmail && (o as Order & { email?: string }).email?.toLowerCase() === cleanEmail)),
  );
}

/* ─────────────── Perfumes ─────────────── */

export async function getPerfumes(): Promise<Perfume[]> {
  if (isFirebaseConfigured && db) {
    const snap = await getDocs(collection(db, 'products'));
    return snap.docs.map((d) => ({ ...(d.data() as Perfume), id: d.id }));
  }
  return readLocal<Perfume>(LOCAL_PRODUCTS);
}

export async function savePerfume(p: Perfume): Promise<void> {
  if (isFirebaseConfigured && db) {
    const { id, ...rest } = p;
    await updateDoc(doc(db, 'products', id), stripUndefined(rest));
    return;
  }
  const rows = readLocal<Perfume>(LOCAL_PRODUCTS);
  writeLocal(LOCAL_PRODUCTS, rows.map((r) => (r.id === p.id ? p : r)));
}

export async function addPerfume(p: Omit<Perfume, 'id'>): Promise<Perfume> {
  if (isFirebaseConfigured && db) {
    const cleanPayload = stripUndefined(p);
    const createdRef = await addDoc(collection(db, 'products'), cleanPayload);
    return { ...p, id: createdRef.id };
  }
  const created = { ...p, id: uid() };
  const rows = readLocal<Perfume>(LOCAL_PRODUCTS);
  writeLocal(LOCAL_PRODUCTS, [created, ...rows]);
  return created;
}

export async function deletePerfume(id: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'products', id));
    return;
  }
  writeLocal(
    LOCAL_PRODUCTS,
    readLocal<Perfume>(LOCAL_PRODUCTS).filter((r) => r.id !== id),
  );
}

export async function seedCatalog(): Promise<void> {
  if (isFirebaseConfigured && db) {
    for (const p of SEED_PERFUMES) {
      await addDoc(collection(db, 'products'), stripUndefined(p));
    }
    return;
  }
  writeLocal(
    LOCAL_PRODUCTS,
    SEED_PERFUMES.map((p, i) => ({ ...p, id: `seed-${i}-${uid()}` })),
  );
}

/* ─────────────── Orders (With Price Snapshot + User Link) ─────────────── */

export async function createOrder(order: Order, email?: string): Promise<void> {
  const orderId = order.id.trim().toUpperCase();
  const currency: 'AED' | 'LKR' = order.currency === 'AED' ? 'AED' : 'LKR';
  const activeUid = order.userId || auth?.currentUser?.uid || undefined;
  const resolvedEmail = (email || auth?.currentUser?.email || '').trim().toLowerCase();

  const snapshots: OrderItemSnapshot[] = order.items.map((item) => {
    const qty = Math.max(1, Math.floor(Number(item.qty || 1)));
    const unitPrice = Number(item.unitPrice ?? 0);
    return {
      perfumeId: item.perfumeId || '',
      nameSnapshot: item.name || 'RIOX Flacon',
      sizeSnapshot: item.size,
      qtySnapshot: qty,
      unitPriceSnapshot: unitPrice,
      lineTotalSnapshot: unitPrice * qty,
      currencySnapshot: currency,
    };
  });

  if (isFirebaseConfigured && db) {
    const { id: _ignored, ...rest } = order;
    void _ignored;

    const payload = stripUndefined({
      ...rest,
      ...(activeUid ? { userId: activeUid } : {}),
      status: 'Pending',
      priceLockedAt: Date.now(),
      itemsSnapshot: snapshots,
      email: resolvedEmail,
      orderRef: orderId,
      isDeleted: false,
      createdAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'orders', orderId), payload);

    if (activeUid) {
      const existingProfile = await getUserProfile(activeUid).catch(() => null);
      const nextCount = (existingProfile?.ordersCount ?? 0) + 1;
      await upsertUserProfile(activeUid, {
        email: resolvedEmail || existingProfile?.email,
        name: order.customerName || existingProfile?.name,
        phone: order.phone || existingProfile?.phone,
        defaultRegion: order.region as Region,
        defaultEmirateOrDistrict: order.emirateOrDistrict || existingProfile?.defaultEmirateOrDistrict,
        defaultAddressLine: order.addressLine || existingProfile?.defaultAddressLine,
        lastOrderId: orderId,
        ordersCount: nextCount,
      }).catch(() => {});
    }
    return;
  }

  const rows = readLocal<Order>(LOCAL_ORDERS);
  writeLocal(
    LOCAL_ORDERS,
    [
      {
        ...order,
        ...(activeUid ? { userId: activeUid } : {}),
        ...(resolvedEmail ? { email: resolvedEmail } : {}),
      },
      ...rows,
    ],
  );
}

export async function getOrders(): Promise<Order[]> {
  if (isFirebaseConfigured && db) {
    const snap = await getDocs(collection(db, 'orders'));
    return snap.docs
      .map((d) => {
        const data = d.data() as Omit<Order, 'id'> & {
          orderRef?: string;
          isDeleted?: boolean;
        };
        return { ...data, id: data.orderRef ?? d.id } as Order & { isDeleted?: boolean };
      })
      .filter((o) => o.isDeleted !== true);
  }
  return readLocal<(Order & { isDeleted?: boolean })>(LOCAL_ORDERS).filter(
    (o) => o.isDeleted !== true,
  );
}

export async function trackOrder(orderId: string, phone: string): Promise<Order | null> {
  const cleanId = orderId.trim().toUpperCase();
  const cleanPhone = phone.replace(/\D/g, '');
  if (!cleanId || cleanPhone.length < 7) return null;

  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'orders', cleanId));
    if (!snap.exists()) return null;
    const data = snap.data() as Omit<Order, 'id'> & {
      orderRef?: string;
      isDeleted?: boolean;
    };
    if (data.isDeleted === true) return null;
    const order = { ...data, id: data.orderRef ?? snap.id } as Order;
    const storedPhone = (order.phone ?? '').replace(/\D/g, '');
    return storedPhone.endsWith(cleanPhone) || cleanPhone.endsWith(storedPhone)
      ? order
      : null;
  }

  const found = readLocal<(Order & { isDeleted?: boolean })>(LOCAL_ORDERS).find(
    (o) =>
      o.isDeleted !== true &&
      o.id.toUpperCase() === cleanId &&
      o.phone.replace(/\D/g, '').endsWith(cleanPhone),
  );
  return found ?? null;
}

export async function updateOrderStatus(
  id: string,
  fields: Partial<Pick<Order, 'status' | 'courierTracking'>>,
): Promise<void> {
  const cleanId = id.trim().toUpperCase();
  const cleanFields = stripUndefined(fields);
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'orders', cleanId), cleanFields);
    return;
  }
  const rows = readLocal<Order>(LOCAL_ORDERS);
  writeLocal(
    LOCAL_ORDERS,
    rows.map((o) => (o.id === cleanId ? { ...o, ...cleanFields } : o)),
  );
}

export async function deleteOrder(id: string): Promise<void> {
  const cleanId = id.trim().toUpperCase();
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'orders', cleanId), {
      isDeleted: true,
      deletedAt: serverTimestamp(),
    });
    return;
  }
  const rows = readLocal<(Order & { isDeleted?: boolean; deletedAt?: number })>(LOCAL_ORDERS);
  writeLocal(
    LOCAL_ORDERS,
    rows.map((o) =>
      o.id === cleanId ? { ...o, isDeleted: true, deletedAt: Date.now() } : o,
    ),
  );
}

/* ─────────────── Subscribers & Inquiries ─────────────── */

export async function addSubscriber(
  email: string,
  region: 'UAE' | 'LK' | 'ALL' = 'ALL',
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return;

  if (isFirebaseConfigured && db) {
    await setDoc(
      doc(db, 'subscribers', cleanEmail),
      { email: cleanEmail, region, updatedAt: serverTimestamp(), createdAt: serverTimestamp() },
      { merge: true },
    );
    return;
  }

  const rows = readLocal<{ email: string; region: string }>(LOCAL_SUBSCRIBERS);
  if (!rows.some((r) => r.email === cleanEmail)) {
    writeLocal(LOCAL_SUBSCRIBERS, [{ email: cleanEmail, region }, ...rows]);
  }
}

export async function addInquiry(input: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): Promise<void> {
  const payload = stripUndefined({
    ...input,
    email: input.email.trim().toLowerCase(),
    status: 'new',
    createdAt: serverTimestamp(),
  });

  if (isFirebaseConfigured && db) {
    await addDoc(collection(db, 'inquiries'), payload);
    return;
  }

  const rows = readLocal<typeof payload>(LOCAL_INQUIRIES);
  writeLocal(LOCAL_INQUIRIES, [payload, ...rows]);
}