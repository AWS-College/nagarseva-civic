import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { encodeGeohash } from '../lib/geohash';
import { buildSeedIssues } from '../data/seedData';

const STORAGE_KEY = 'nagarlens_complaints_v1';
const PARKING_AUDITS_STORAGE_KEY = 'nagarlens_parking_audits_v1';
const COLLECTION_NAME = 'complaints';
const PARKING_AUDITS_COLLECTION = 'parkingAudits';
const CHANNEL_NAME = 'nagarlens_complaints_sync';
const MAX_IMAGE_WIDTH = 640;
const INITIAL_JPEG_QUALITY = 0.65;
const MAX_DATA_URL_BYTES = 150 * 1024;

function readLocalIssues() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  const seeded = buildSeedIssues();
  writeLocalIssues(seeded);
  return seeded;
}

function writeLocalIssues(issues) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(issues));
    window.dispatchEvent(new CustomEvent('nagarseva-issues-updated'));
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: 'sync' });
      ch.close();
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Resize and compress an image File on an HTML5 <canvas>
 * (max width configurable, default 640px; JPEG quality 0.65, capped under ~150 KB)
 * and return a base64 data URL directly—bypassing Firebase Storage.
 */
export async function compressImageToDataUrl(file, maxWidth = MAX_IMAGE_WIDTH) {
  if (!file) return null;

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imageUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    let quality = INITIAL_JPEG_QUALITY;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);

    // Step down quality if the base64 string exceeds ~150 KB
    while (dataUrl.length > MAX_DATA_URL_BYTES * 1.37 && quality > 0.3) {
      quality = Number((quality - 0.1).toFixed(2));
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

function normalizeIssueDoc(id, data) {
  const photo = data.imageUrl || data.beforePhotoUrl || data.photoUrl || null;
  const lat = data.coordinates?.lat ?? data.lat ?? 22.5448;
  const lng = data.coordinates?.lng ?? data.lng ?? 88.3426;
  const wardNo = data.wardNo ?? null;
  const wardArea = data.wardArea || data.ward || '';
  const municipalityId = data.municipalityId || (data.city ? data.city.toLowerCase() : 'kolkata');
  const status = data.status === 'open' ? 'pending' : data.status || 'pending';

  return {
    ...data,
    id: data.id || id,
    docId: id,
    municipalityId,
    wardNo,
    wardArea,
    description: data.description || data.citizenNote || data.englishSummary || '',
    lat: Number(lat),
    lng: Number(lng),
    coordinates: { lat: Number(lat), lng: Number(lng) },
    imageUrl: photo,
    beforePhotoUrl: photo,
    photoUrl: photo,
    resolutionImageUrl: data.resolutionImageUrl || data.afterPhotoUrl || null,
    aiVerifiedResolution: Boolean(data.aiVerifiedResolution),
    status,
  };
}

/**
 * Subscribe to all civic reports (used for Officer Operations Console & Safe City Map).
 */
export function subscribeToIssues(onUpdate, onError) {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => normalizeIssueDoc(d.id, d.data()));
        onUpdate(items);
      },
      (err) => {
        console.error('Firestore subscription error:', err);
        if (onError) onError(err);
      }
    );
  }

  onUpdate(readLocalIssues());

  const handleLocal = () => onUpdate(readLocalIssues());
  window.addEventListener('nagarseva-issues-updated', handleLocal);
  window.addEventListener('storage', handleLocal);

  let channel = null;
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = handleLocal;
  }

  return () => {
    window.removeEventListener('nagarseva-issues-updated', handleLocal);
    window.removeEventListener('storage', handleLocal);
    if (channel) channel.close();
  };
}

/**
 * Subscribe ONLY to reports submitted by a specific citizen (citizenUid == currentUser.uid).
 */
export function subscribeToCitizenIssues(citizenUid, onUpdate, onError) {
  if (!citizenUid) {
    onUpdate([]);
    return () => {};
  }

  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('citizenUid', '==', citizenUid)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs
          .map((d) => normalizeIssueDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        onUpdate(items);
      },
      (err) => {
        console.error('Citizen reports subscription error:', err);
        if (onError) onError(err);
      }
    );
  }

  const filterLocal = () => {
    const all = readLocalIssues();
    onUpdate(all.filter((i) => i.citizenUid === citizenUid));
  };

  filterLocal();
  window.addEventListener('nagarseva-issues-updated', filterLocal);
  window.addEventListener('storage', filterLocal);

  let channel = null;
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = filterLocal;
  }

  return () => {
    window.removeEventListener('nagarseva-issues-updated', filterLocal);
    window.removeEventListener('storage', filterLocal);
    if (channel) channel.close();
  };
}

/**
 * Create a new civic complaint in the `complaints` Firestore collection
 * with compressed base64 imageUrl directly in Firestore (zero Storage calls).
 */
export async function createCivicIssue({
  municipalityId,
  municipalityName,
  city,
  state,
  wardNo,
  wardArea,
  ward,
  category,
  lat,
  lng,
  citizenNote,
  description,
  amountPaid,
  officialRate,
  isOvercharged,
  citizenUid,
  citizenName,
  photoFile,
  aiResult,
}) {
  const ticketCode = `NL-${Date.now().toString(36).toUpperCase()}`;
  const numericLat = Number(lat);
  const numericLng = Number(lng);
  const geohash = encodeGeohash(numericLat, numericLng);
  const imageUrl = await compressImageToDataUrl(photoFile);
  const finalDescription = (description || citizenNote || '').trim();
  const finalWardNo = wardNo ? Number(wardNo) : 1;
  const finalWardArea = wardArea || ward || `${city || 'Kolkata'} Ward ${finalWardNo}`;
  const displayWard = ward || `Ward ${finalWardNo} · ${finalWardArea}`;

  const payload = {
    id: ticketCode,
    citizenUid: citizenUid || 'anonymous',
    citizenName: citizenName || 'Citizen',
    municipalityId: municipalityId || (city ? city.toLowerCase() : 'kolkata'),
    municipalityName: municipalityName || city || 'Kolkata Municipal Corporation (KMC)',
    city: city || 'Kolkata',
    state: state || 'West Bengal',
    wardNo: finalWardNo,
    wardArea: finalWardArea,
    ward: displayWard,
    category,
    severity: aiResult?.severity || (isOvercharged ? 'high' : 'normal'),
    status: 'pending',
    coordinates: { lat: numericLat, lng: numericLng },
    lat: numericLat,
    lng: numericLng,
    geohash,
    description: finalDescription,
    citizenNote: finalDescription,
    amountPaid: amountPaid != null && amountPaid !== '' ? Number(amountPaid) : null,
    officialRate: officialRate != null && officialRate !== '' ? Number(officialRate) : null,
    isOvercharged: Boolean(isOvercharged),
    detectedLanguage: aiResult?.detectedLanguage || 'en',
    englishSummary: aiResult?.englishSummary || finalDescription || 'Civic issue reported by citizen.',
    recommendedAction: aiResult?.recommendedAction || 'Assign ward inspection team',
    aiMode: aiResult?.aiMode || 'local_fallback',
    imageUrl,
    beforePhotoUrl: imageUrl,
    photoUrl: imageUrl,
    afterPhotoUrl: null,
    resolutionNote: null,
    createdAt: Date.now(),
    resolvedAt: null,
  };

  if (isFirebaseConfigured && db) {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
    return { ...payload, docId: docRef.id };
  }

  const current = readLocalIssues();
  writeLocalIssues([payload, ...current]);
  return payload;
}

/**
 * Compute great-circle distance in meters between two GPS coordinates using Haversine formula.
 */
export function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Submit a Vision AI waterlogging/road complaint with ~100m geo-duplicate merging:
 * Checks active tickets in the same city within 100m; if found, increments affectedCitizensCount
 * instead of creating a duplicate ticket.
 */
export async function submitOrMergeWaterloggingComplaint({
  municipalityId,
  municipalityName,
  city,
  state,
  wardNo,
  wardArea,
  lat,
  lng,
  landmark,
  description,
  issueCategory,
  estimatedDepthCm,
  severityScore,
  recommendedDepartment,
  isValidRoadIssue,
  citizenUid,
  citizenName,
  compressedImageUrl,
}) {
  const numericLat = Number(lat);
  const numericLng = Number(lng);
  const muniId = (municipalityId || city || 'kolkata').toLowerCase();

  let activeCityTickets = [];
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(
        query(collection(db, COLLECTION_NAME), where('municipalityId', '==', muniId))
      );
      activeCityTickets = snap.docs
        .map((d) => normalizeIssueDoc(d.id, d.data()))
        .filter((t) => t.status !== 'resolved');
    } catch (err) {
      console.error('Geo-dedup query failed:', err);
      throw err;
    }
  } else {
    activeCityTickets = readLocalIssues().filter(
      (t) => (t.municipalityId || t.city || '').toLowerCase() === muniId && t.status !== 'resolved'
    );
  }

  let closestMatch = null;
  let closestDist = Infinity;
  for (const ticket of activeCityTickets) {
    if (!Number.isFinite(ticket.lat) || !Number.isFinite(ticket.lng)) continue;
    const dist = haversineDistanceMeters(numericLat, numericLng, ticket.lat, ticket.lng);
    if (dist <= 100 && dist < closestDist) {
      closestDist = dist;
      closestMatch = ticket;
    }
  }

  if (closestMatch) {
    const nextCount = Number(closestMatch.affectedCitizensCount || 1) + 1;
    if (isFirebaseConfigured && db) {
      try {
        await updateDoc(doc(db, COLLECTION_NAME, closestMatch.docId), {
          affectedCitizensCount: nextCount,
        });
      } catch (err) {
        console.error('Geo-dedup updateDoc failed on doc:', closestMatch.docId, err);
        throw err;
      }
    } else {
      const next = readLocalIssues().map((item) =>
        item.id === closestMatch.id ? { ...item, affectedCitizensCount: nextCount } : item
      );
      writeLocalIssues(next);
    }
    return {
      merged: true,
      distanceMeters: Math.round(closestDist),
      ticket: { ...closestMatch, affectedCitizensCount: nextCount },
    };
  }

  const mappedCategory =
    issueCategory === 'Pothole / Damaged Road' ? 'road_hazard' : 'waterlogging';
  const mappedSeverity =
    severityScore >= 8 ? 'critical' : severityScore >= 5 ? 'high' : 'normal';
  const ticketCode = `NL-${Date.now().toString(36).toUpperCase()}`;
  const finalWardNo = wardNo ? Number(wardNo) : 1;
  const finalWardArea = wardArea || landmark || `${city} Ward ${finalWardNo}`;
  const payload = {
    id: ticketCode,
    citizenUid: citizenUid || 'anonymous',
    citizenName: citizenName || 'Citizen',
    municipalityId: muniId,
    municipalityName: municipalityName || city,
    city: city || 'Kolkata',
    state: state || 'West Bengal',
    wardNo: finalWardNo,
    wardArea: finalWardArea,
    ward: `Ward ${finalWardNo} · ${finalWardArea}`,
    category: mappedCategory,
    severity: mappedSeverity,
    status: 'pending',
    coordinates: { lat: numericLat, lng: numericLng },
    lat: numericLat,
    lng: numericLng,
    geohash: encodeGeohash(numericLat, numericLng),
    description: (description || '').trim(),
    citizenNote: (description || '').trim(),
    landmark: (landmark || '').trim(),
    aiIssueCategory: issueCategory || 'Severe Waterlogging',
    estimatedDepthCm: Number(estimatedDepthCm) || 0,
    severityScore: Math.min(10, Math.max(1, Math.round(Number(severityScore) || 7))),
    recommendedDepartment: recommendedDepartment || 'Municipal Drainage Dept',
    isValidRoadIssue: Boolean(isValidRoadIssue ?? true),
    affectedCitizensCount: 1,
    isOvercharged: false,
    amountPaid: null,
    officialRate: null,
    detectedLanguage: 'en',
    englishSummary: (description || '').trim() || `${issueCategory} reported near ${finalWardArea}.`,
    recommendedAction: `Dispatch ${recommendedDepartment || 'ward engineering team'}`,
    aiMode: 'vision_ai_scanner',
    imageUrl: compressedImageUrl || null,
    beforePhotoUrl: compressedImageUrl || null,
    photoUrl: compressedImageUrl || null,
    afterPhotoUrl: null,
    resolutionNote: null,
    createdAt: Date.now(),
    resolvedAt: null,
  };

  if (isFirebaseConfigured && db) {
    try {
      const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
      return { merged: false, ticket: { ...payload, docId: docRef.id } };
    } catch (err) {
      console.error(
        'Vision AI addDoc failed:',
        err.code,
        'keys:',
        payload.affectedCitizensCount,
        payload.estimatedDepthCm,
        payload.severityScore,
        payload.recommendedDepartment,
        payload.landmark,
        payload.aiIssueCategory,
        payload.isValidRoadIssue,
        'imgLen:',
        payload.imageUrl?.length
      );
      throw err;
    }
  }

  const current = readLocalIssues();
  writeLocalIssues([payload, ...current]);
  return { merged: false, ticket: payload };
}

/**
 * Save a Parking Overcharge OCR Audit to the `parkingAudits` Firestore collection.
 */
export async function createParkingAudit({
  citizenUid,
  citizenName,
  city,
  municipalityId,
  vehicleType,
  durationHours,
  chargedAmount,
  officialRatePerHour,
  officialTotalRate,
  overchargeAmount,
  isOvercharged,
  zone,
  contractor,
  imageUrl,
}) {
  const auditCode = `PA-${Date.now().toString(36).toUpperCase()}`;
  const payload = {
    id: auditCode,
    citizenUid: citizenUid || 'anonymous',
    citizenName: citizenName || 'Citizen',
    city: city || 'Kolkata',
    municipalityId: (municipalityId || city || 'kolkata').toLowerCase(),
    vehicleType: vehicleType || '4W',
    durationHours: Number(durationHours) || 1,
    chargedAmount: Number(chargedAmount) || 0,
    officialRatePerHour: Number(officialRatePerHour) || 20,
    officialTotalRate: Number(officialTotalRate) || 20,
    overchargeAmount: Number(overchargeAmount) || 0,
    isOvercharged: Boolean(isOvercharged),
    zone: (zone || 'Municipal Parking Zone').trim(),
    contractor: (contractor || 'Unverified Attendant').trim(),
    imageUrl: imageUrl || null,
    status: 'flagged',
    createdAt: Date.now(),
  };

  if (isFirebaseConfigured && db) {
    const docRef = await addDoc(collection(db, PARKING_AUDITS_COLLECTION), payload);
    return { ...payload, docId: docRef.id };
  }

  try {
    const raw = localStorage.getItem(PARKING_AUDITS_STORAGE_KEY);
    const existing = raw ? JSON.parse(raw) : [];
    localStorage.setItem(PARKING_AUDITS_STORAGE_KEY, JSON.stringify([payload, ...existing]));
  } catch {
    // ignore storage errors
  }
  return payload;
}

/**
 * Subscribe to Parking Overcharge OCR Audits (`parkingAudits` collection).
 */
export function subscribeToParkingAudits(onUpdate, onError) {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, PARKING_AUDITS_COLLECTION), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({ ...d.data(), docId: d.id }));
        onUpdate(items);
      },
      (err) => {
        console.error('Parking audits subscription error:', err);
        if (onError) onError(err);
      }
    );
  }

  try {
    const raw = localStorage.getItem(PARKING_AUDITS_STORAGE_KEY);
    onUpdate(raw ? JSON.parse(raw) : []);
  } catch {
    onUpdate([]);
  }
  return () => {};
}

/**
 * Update a report's status (e.g., to in_progress).
 */
export async function updateIssueStatus(issueId, status, docId = null) {
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, COLLECTION_NAME, docId || issueId), { status });
  } else {
    const next = readLocalIssues().map((item) =>
      item.id === issueId ? { ...item, status } : item
    );
    writeLocalIssues(next);
  }
}

/**
 * Resolve a civic ticket with a mandatory compressed 'After' resolution proof photo
 * and AI verification metadata saved directly in Firestore.
 */
export async function resolveCivicIssue({
  issueId,
  docId,
  afterPhotoFile,
  resolutionImageUrl,
  aiVerifiedResolution = false,
  resolutionNote,
}) {
  if (!afterPhotoFile && !resolutionImageUrl) {
    throw new Error("A 'Resolution Proof Photo' is required to resolve this ticket.");
  }

  const finalPhotoUrl = resolutionImageUrl || (await compressImageToDataUrl(afterPhotoFile, 800));
  const resolvedAt = Date.now();
  const note = resolutionNote || 'Issue resolved and verified on site.';

  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, COLLECTION_NAME, docId || issueId), {
      status: 'resolved',
      afterPhotoUrl: finalPhotoUrl,
      resolutionImageUrl: finalPhotoUrl,
      aiVerifiedResolution: Boolean(aiVerifiedResolution),
      resolutionNote: note,
      resolvedAt,
    });
  } else {
    const next = readLocalIssues().map((item) =>
      item.id === issueId
        ? {
            ...item,
            status: 'resolved',
            afterPhotoUrl: finalPhotoUrl,
            resolutionImageUrl: finalPhotoUrl,
            aiVerifiedResolution: Boolean(aiVerifiedResolution),
            resolutionNote: note,
            resolvedAt,
          }
        : item
    );
    writeLocalIssues(next);
  }
}

/**
 * Seed realistic Kolkata & Haldia (plus Patna/Ranchi) ward data into Firestore or local store.
 */
export async function seedKolkataAndHaldiaWards() {
  const seeds = buildSeedIssues().map((s) => ({
    ...s,
    beforePhotoUrl: s.photoUrl,
  }));

  if (isFirebaseConfigured && db) {
    const batch = writeBatch(db);
    seeds.forEach((issue) => {
      batch.set(doc(db, COLLECTION_NAME, issue.id), issue, { merge: true });
    });
    await batch.commit();
  } else {
    const current = readLocalIssues();
    const existingIds = new Set(current.map((i) => i.id));
    const merged = [...current];
    seeds.forEach((s) => {
      if (!existingIds.has(s.id)) merged.push(s);
    });
    merged.sort((a, b) => b.createdAt - a.createdAt);
    writeLocalIssues(merged);
  }

  return seeds.length;
}
