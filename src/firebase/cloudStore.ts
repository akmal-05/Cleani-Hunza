import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { createSeedData } from '../data/seedData';
import { GeoPin, HeaderPhotos, Place, Report, Volunteer } from '../types';
import { OperationType, auth, db, handleFirestoreError } from './config';
import { uploadPhotoToCloud } from './storage';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) {
    return val;
  }
  return new Date().toISOString();
}

export function mapReportDoc(data: Record<string, unknown>, docId: string): Report {
  const lat = typeof data.lat === 'number' ? data.lat : undefined;
  const lng = typeof data.lng === 'number' ? data.lng : undefined;
  return {
    id: typeof data.id === 'string' ? data.id : docId,
    spot: String(data.spot || ''),
    village: String(data.village || ''),
    landmark: typeof data.landmark === 'string' && data.landmark ? data.landmark : undefined,
    location:
      lat !== undefined && lng !== undefined ? { lat, lng } : undefined,
    note: String(data.note || ''),
    status:
      data.status === 'cleaned' || data.status === 'waiting_approval'
        ? data.status
        : 'not_cleaned',
    beforePhoto: String(data.beforePhoto || ''),
    afterPhoto:
      typeof data.afterPhoto === 'string' && data.afterPhoto
        ? data.afterPhoto
        : undefined,
    rejectionReason:
      typeof data.rejectionReason === 'string' && data.rejectionReason
        ? data.rejectionReason
        : undefined,
    rejectedAt:
      data.rejectedAt !== undefined && data.rejectedAt !== null
        ? toIsoString(data.rejectedAt)
        : undefined,
    submittedByVolunteerId:
      typeof data.submittedByVolunteerId === 'string' && data.submittedByVolunteerId
        ? data.submittedByVolunteerId
        : undefined,
    cleanedByVolunteerId:
      typeof data.cleanedByVolunteerId === 'string' && data.cleanedByVolunteerId
        ? data.cleanedByVolunteerId
        : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapVolunteerDoc(data: Record<string, unknown>, docId: string): Volunteer {
  return {
    id: typeof data.id === 'string' ? data.id : docId,
    firstName: String(data.firstName || ''),
    phone: '', // Phone numbers stay strictly private in volunteerPrivate
    village: String(data.village || ''),
    points: typeof data.points === 'number' ? data.points : 0,
    cleanupsCount: typeof data.cleanupsCount === 'number' ? data.cleanupsCount : 0,
    streakDays: typeof data.streakDays === 'number' ? data.streakDays : 0,
    profilePhoto:
      typeof data.profilePhoto === 'string' && data.profilePhoto
        ? data.profilePhoto
        : undefined,
    isUnder18: Boolean(data.isUnder18),
    parentPermission: Boolean(data.parentPermission),
    joinedAt: toIsoString(data.createdAt),
  };
}

export function mapPlaceDoc(data: Record<string, unknown>, docId: string): Place {
  return {
    id: typeof data.id === 'string' ? data.id : docId,
    name: String(data.name || ''),
    village: String(data.village || ''),
  };
}

export async function createCloudReport(input: {
  id: string;
  spot: string;
  village: string;
  landmark?: string;
  location?: GeoPin;
  note: string;
  beforePhoto: string;
}): Promise<void> {
  const path = `reports/${input.id}`;
  try {
    const beforePhotoUrl = await uploadPhotoToCloud(
      input.beforePhoto,
      `reports/${input.id}/before.jpg`
    );
    const payload: Record<string, unknown> = {
      id: input.id,
      spot: input.spot.trim().slice(0, 140),
      village: input.village.trim().slice(0, 80),
      note: input.note.trim().slice(0, 600),
      beforePhoto: beforePhotoUrl,
      status: 'not_cleaned',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.landmark?.trim()) {
      payload.landmark = input.landmark.trim().slice(0, 160);
    }
    if (input.location) {
      payload.lat = input.location.lat;
      payload.lng = input.location.lng;
    }
    await setDoc(doc(db, 'reports', input.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitCloudAfterPhoto(
  reportId: string,
  volunteerId: string,
  afterPhoto: string
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    const afterPhotoUrl = await uploadPhotoToCloud(
      afterPhoto,
      `reports/${reportId}/after_${Date.now()}.jpg`
    );
    await updateDoc(doc(db, 'reports', reportId), {
      status: 'waiting_approval',
      afterPhoto: afterPhotoUrl,
      submittedByVolunteerId: volunteerId,
      rejectionReason: deleteField(),
      rejectedAt: deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function approveCloudReport(
  report: Report,
  awardedVolunteer?: Volunteer
): Promise<void> {
  const path = `reports/${report.id}`;
  try {
    const batch = writeBatch(db);
    const awardedVolunteerId = report.submittedByVolunteerId;
    const reportUpdates: Record<string, unknown> = {
      status: 'cleaned',
      updatedAt: serverTimestamp(),
    };
    if (awardedVolunteerId) {
      reportUpdates.cleanedByVolunteerId = awardedVolunteerId;
    }
    batch.update(doc(db, 'reports', report.id), reportUpdates);

    if (awardedVolunteerId) {
      const volRef = doc(db, 'volunteers', awardedVolunteerId);
      const volSnap = await getDoc(volRef);
      if (volSnap.exists()) {
        batch.update(volRef, {
          points: increment(10),
          cleanupsCount: increment(1),
          streakDays: increment(1),
          updatedAt: serverTimestamp(),
        });
      } else if (awardedVolunteer) {
        batch.set(volRef, {
          id: awardedVolunteer.id,
          firstName: awardedVolunteer.firstName,
          village: awardedVolunteer.village,
          points: awardedVolunteer.points + 10,
          cleanupsCount: awardedVolunteer.cleanupsCount + 1,
          streakDays: Math.min(7, awardedVolunteer.streakDays + 1),
          isUnder18: awardedVolunteer.isUnder18,
          parentPermission: awardedVolunteer.parentPermission,
          ...(awardedVolunteer.profilePhoto
            ? { profilePhoto: awardedVolunteer.profilePhoto }
            : {}),
          createdAt: awardedVolunteer.joinedAt,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function rejectCloudReport(
  reportId: string,
  reason: string
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status: 'not_cleaned',
      afterPhoto: deleteField(),
      submittedByVolunteerId: deleteField(),
      rejectionReason: reason.trim().slice(0, 280),
      rejectedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function editCloudReport(
  reportId: string,
  updates: Partial<Pick<Report, 'spot' | 'village' | 'landmark' | 'note' | 'status'>>
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.spot !== undefined) payload.spot = updates.spot.trim().slice(0, 140);
    if (updates.village !== undefined) payload.village = updates.village.trim().slice(0, 80);
    if (updates.note !== undefined) payload.note = updates.note.trim().slice(0, 600);
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.landmark !== undefined) {
      payload.landmark = updates.landmark.trim()
        ? updates.landmark.trim().slice(0, 160)
        : deleteField();
    }
    await updateDoc(doc(db, 'reports', reportId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudReport(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function registerCloudVolunteer(input: {
  id: string;
  firstName: string;
  phone: string;
  village: string;
  profilePhoto?: string;
  isUnder18: boolean;
  parentPermission: boolean;
}): Promise<void> {
  const path = `volunteers/${input.id}`;
  try {
    const profilePhotoUrl = input.profilePhoto
      ? await uploadPhotoToCloud(
          input.profilePhoto,
          `volunteers/${input.id}/avatar.jpg`
        )
      : undefined;

    const uid = auth.currentUser?.emailVerified ? auth.currentUser.uid : undefined;
    const batch = writeBatch(db);

    const publicPayload: Record<string, unknown> = {
      id: input.id,
      firstName: input.firstName.trim().slice(0, 60),
      village: input.village.trim().slice(0, 80),
      points: 0,
      cleanupsCount: 0,
      streakDays: 1,
      isUnder18: input.isUnder18,
      parentPermission: input.isUnder18 ? input.parentPermission : true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (profilePhotoUrl) publicPayload.profilePhoto = profilePhotoUrl;
    if (uid) publicPayload.ownerUid = uid;

    const privatePayload: Record<string, unknown> = {
      volunteerId: input.id,
      phone: input.phone.trim().slice(0, 30),
      createdAt: serverTimestamp(),
    };
    if (uid) privatePayload.ownerUid = uid;

    batch.set(doc(db, 'volunteers', input.id), publicPayload);
    batch.set(doc(db, 'volunteerPrivate', input.id), privatePayload);

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addCloudPlace(place: Place): Promise<void> {
  const path = `places/${place.id}`;
  try {
    await setDoc(doc(db, 'places', place.id), {
      id: place.id,
      name: place.name.trim().slice(0, 120),
      village: place.village.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editCloudPlace(
  placeId: string,
  updates: { name: string; village: string }
): Promise<void> {
  const path = `places/${placeId}`;
  try {
    await updateDoc(doc(db, 'places', placeId), {
      name: updates.name.trim().slice(0, 120),
      village: updates.village.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudHeaderPhotos(
  nextPhotos: HeaderPhotos
): Promise<void> {
  const path = 'appConfig/headerPhotos';
  try {
    const welcomePhoto = nextPhotos.welcome
      ? await uploadPhotoToCloud(nextPhotos.welcome, 'headers/welcome.jpg')
      : deleteField();
    const reportPhoto = nextPhotos.report
      ? await uploadPhotoToCloud(nextPhotos.report, 'headers/report.jpg')
      : deleteField();
    const publicPhoto = nextPhotos.public
      ? await uploadPhotoToCloud(nextPhotos.public, 'headers/public.jpg')
      : deleteField();

    await setDoc(
      doc(db, 'appConfig', 'headerPhotos'),
      {
        welcomePhoto,
        reportPhoto,
        publicPhoto,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Admin-only action: resets Firestore collections back to the exact Hunza sample dataset.
 */
export async function seedCloudDatabase(): Promise<void> {
  try {
    const seed = createSeedData();

    // Clear existing docs in reports, volunteers, volunteerPrivate, places
    const collectionsToClear = ['reports', 'volunteers', 'volunteerPrivate', 'places'];
    for (const colName of collectionsToClear) {
      const snap = await getDocs(collection(db, colName));
      if (!snap.empty) {
        const delBatch = writeBatch(db);
        snap.docs.forEach((d) => delBatch.delete(d.ref));
        await delBatch.commit();
      }
    }

    const writeBatchOps = writeBatch(db);

    for (const r of seed.reports) {
      const docData: Record<string, unknown> = {
        id: r.id,
        spot: r.spot,
        village: r.village,
        note: r.note,
        beforePhoto: r.beforePhoto,
        status: r.status,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
      if (r.landmark) docData.landmark = r.landmark;
      if (r.location) {
        docData.lat = r.location.lat;
        docData.lng = r.location.lng;
      }
      if (r.afterPhoto) docData.afterPhoto = r.afterPhoto;
      if (r.submittedByVolunteerId) docData.submittedByVolunteerId = r.submittedByVolunteerId;
      if (r.cleanedByVolunteerId) docData.cleanedByVolunteerId = r.cleanedByVolunteerId;
      writeBatchOps.set(doc(db, 'reports', r.id), docData);
    }

    for (const v of seed.volunteers) {
      const volPublic: Record<string, unknown> = {
        id: v.id,
        firstName: v.firstName,
        village: v.village,
        points: v.points,
        cleanupsCount: v.cleanupsCount,
        streakDays: v.streakDays,
        isUnder18: v.isUnder18,
        parentPermission: v.parentPermission,
        createdAt: v.joinedAt,
        updatedAt: v.joinedAt,
      };
      if (v.profilePhoto) volPublic.profilePhoto = v.profilePhoto;
      writeBatchOps.set(doc(db, 'volunteers', v.id), volPublic);

      writeBatchOps.set(doc(db, 'volunteerPrivate', v.id), {
        volunteerId: v.id,
        phone: v.phone,
        createdAt: v.joinedAt,
      });
    }

    for (const p of seed.places) {
      writeBatchOps.set(doc(db, 'places', p.id), {
        id: p.id,
        name: p.name,
        village: p.village,
        updatedAt: seed.lastUpdatedAt,
      });
    }

    writeBatchOps.set(doc(db, 'appConfig', 'meta'), {
      seeded: true,
      updatedAt: serverTimestamp(),
    });

    await writeBatchOps.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'appConfig/meta');
  }
}
