import { getGenerativeModel, Schema } from 'firebase/ai';
import { ai, isFirebaseConfigured } from './firebase';

const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-4-hydrogen';
const AI_TIMEOUT_MS = 5000;

const triageSchema = Schema.object({
  properties: {
    severity: Schema.string({
      enum: ['critical', 'high', 'normal'],
      description:
        'critical = immediate life/flood/electrical/collapse/open manhole/drain choke hazard; high = road hazard, severe waste/overcharge; normal = minor civic issue',
    }),
    englishSummary: Schema.string({
      description:
        'Concise 1-sentence English summary for a municipal ward officer, translating Bengali or Hindi notes if needed.',
    }),
    detectedLanguage: Schema.string({
      enum: ['bn', 'hi', 'en'],
      description: 'Primary language of the citizen note: bn (Bengali), hi (Hindi), or en (English).',
    }),
    recommendedAction: Schema.string({
      description: 'Short municipal action step (max 10 words).',
    }),
  },
});

async function fileToGenerativePart(file) {
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  return {
    inlineData: {
      data: base64,
      mimeType: file.type || 'image/jpeg',
    },
  };
}

/**
 * Deterministic keyword-based fallback classifier when Firebase AI Logic
 * is unavailable, disabled, or exceeds the 5-second timeout.
 */
function classifyIssueLocally({ note, category, city, ward }) {
  const text = (note || '').toLowerCase();
  const hasBengali = /[\u0980-\u09FF]/.test(note || '');
  const hasHindi = /[\u0900-\u097F]/.test(note || '');
  const detectedLanguage = hasBengali ? 'bn' : hasHindi ? 'hi' : 'en';

  const criticalTerms = [
    'knee', 'waist', 'flood', 'electric', 'wire', 'collapse', 'hospital', 'school', 'emergency',
    'manhole', 'open drain',
    'কোমর', 'হাঁটু', 'বিদ্যুৎ', 'ডুবে', 'জরুরি', 'বন্য', 'ম্যানহোল',
    'कमर', 'घुटने', 'बिजली', 'करंट', 'डूब', 'आपात', 'मैनहोल',
  ];
  const highTerms = [
    'blocked', 'choked', 'overflow', 'overcharge', 'extort', 'broken', 'pothole', 'garbage', 'stink',
    'বন্ধ', 'জম', 'ভাঙা', 'বেশি টাকা', 'আবর্জনা', 'দুর্গন্ধ',
    'जाम', 'बंद', 'टूटा', 'ज़्यादा पैसे', 'कचरा', 'बदबू',
  ];

  let severity = 'normal';
  if (
    category === 'drain_chokepoint' ||
    category === 'waterlogging' ||
    criticalTerms.some((t) => text.includes(t))
  ) {
    severity = 'critical';
  } else if (
    category === 'road_hazard' ||
    category === 'overcharge_flag' ||
    category === 'parking_overcharge' ||
    highTerms.some((t) => text.includes(t))
  ) {
    severity = 'high';
  }

  const categorySummaryMap = {
    drain_chokepoint: 'Stormwater drain chokepoint reported requiring immediate desilting',
    waterlogging: 'Severe street waterlogging affecting pedestrian and vehicle movement',
    parking_overcharge: 'Unauthorized parking fee overcharge flagged by citizen',
    overcharge_flag: 'Unauthorized parking or civic fee overcharge flagged by citizen',
    sanitation_waste: 'Accumulated solid waste / sanitation overflow needing clearance',
    road_hazard: 'Road surface hazard / deep pothole posing commuter risk',
  };

  const actionMap = {
    drain_chokepoint: 'Dispatch desilting crew & gully sucker unit',
    waterlogging: 'Deploy portable dewatering pump & clear catch-pits',
    parking_overcharge: 'Send enforcement inspector & verify rate board',
    overcharge_flag: 'Send enforcement inspector & verify rate board',
    sanitation_waste: 'Assign compactor van & ward sanitation team',
    road_hazard: 'Place safety cones & schedule cold-mix patch',
  };

  const langLabel = detectedLanguage === 'bn' ? 'Bengali' : detectedLanguage === 'hi' ? 'Hindi' : 'English';
  const baseSummary = categorySummaryMap[category] || 'Civic issue reported by citizen';
  const englishSummary = `${baseSummary} near ${ward || city || 'ward'} (${langLabel} report).`;

  return {
    severity,
    englishSummary,
    detectedLanguage,
    recommendedAction: actionMap[category] || 'Inspect site and assign ward team',
    aiMode: 'local_fallback',
  };
}

/**
 * Classify a citizen's civic issue using Firebase AI Logic with a strict 5-second timeout,
 * falling back immediately to local keyword-based classification on timeout or error.
 */
export async function classifyCivicIssue({ note, category, imageFile, city, ward }) {
  if (!isFirebaseConfigured || !ai) {
    return classifyIssueLocally({ note, category, city, ward });
  }

  let timeoutId;
  try {
    const model = getGenerativeModel(ai, {
      model: GEMINI_MODEL,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: triageSchema,
        temperature: 0.2,
      },
    });

    const prompt = `You are a Municipal Triage AI for cities in West Bengal, Bihar, and Jharkhand (India).
Analyze the citizen's report (which may be in Bengali, Hindi, or English) and optional photo.
Category selected: ${category}
Location: ${ward || ''}, ${city || ''}
Citizen note: "${note || 'No text note provided'}"

Classify severity into 'critical', 'high', or 'normal', and write a clear 1-sentence English summary for the Municipal Ward Officer.`;

    const parts = [prompt];
    if (imageFile) {
      parts.push(await fileToGenerativePart(imageFile));
    }

    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error('AI triage timeout after 5s')), AI_TIMEOUT_MS);
    });

    const result = await Promise.race([model.generateContent(parts), timeoutPromise]);
    clearTimeout(timeoutId);

    const parsed = JSON.parse(result.response.text());

    return {
      severity: ['critical', 'high', 'normal'].includes(parsed.severity)
        ? parsed.severity
        : 'normal',
      englishSummary: parsed.englishSummary || 'Civic issue reported.',
      detectedLanguage: parsed.detectedLanguage || 'en',
      recommendedAction: parsed.recommendedAction || 'Assign ward inspection team',
      aiMode: 'firebase_ai_logic',
    };
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn('Firebase AI Logic fallback triggered:', err?.message || err);
    return classifyIssueLocally({ note, category, city, ward });
  }
}
