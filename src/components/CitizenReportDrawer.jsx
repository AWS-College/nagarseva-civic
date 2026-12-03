import { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Loader2,
  MapPin,
  Send,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { ISSUE_CATEGORIES } from '../data/seedData';
import { getMunicipalityById, getWardsForMunicipality } from '../data/wardsData';
import { classifyCivicIssue } from '../lib/aiTriage';
import { createCivicIssue } from '../services/civicStore';
import { useAuth } from '../context/AuthContext';
import WardSelector from './WardSelector';

export default function CitizenReportDrawer({
  isOpen,
  onToggle,
  onClose,
  defaultCity,
  lockedCity = null,
  mapCenter,
  prefillData,
  onRequireAuth,
  onIssueCreated,
}) {
  const { currentUser } = useAuth();
  const initialMuni = getMunicipalityById(
    lockedCity || (defaultCity && defaultCity !== 'all' ? defaultCity : 'kolkata')
  );
  const initialWards = getWardsForMunicipality(initialMuni.id);

  const [municipalityId, setMunicipalityId] = useState(initialMuni.id);
  const [wardNo, setWardNo] = useState(initialWards[0]?.wardNo || 1);
  const [wardArea, setWardArea] = useState(initialWards[0]?.area || initialMuni.city);
  const [category, setCategory] = useState('waterlogging');
  const [coords, setCoords] = useState({
    lat: mapCenter?.[0] ?? initialMuni.center[0],
    lng: mapCenter?.[1] ?? initialMuni.center[1],
  });
  const [gpsLocked, setGpsLocked] = useState(false);
  const [amountPaid, setAmountPaid] = useState('');
  const [officialRate, setOfficialRate] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [note, setNote] = useState('');
  const [noteLang, setNoteLang] = useState('bn');
  const [submitting, setSubmitting] = useState(false);
  const [aiFeedback, setAiFeedback] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const target = lockedCity || (defaultCity && defaultCity !== 'all' ? defaultCity : null);
    if (target) {
      const m = getMunicipalityById(target);
      const wList = getWardsForMunicipality(m.id);
      setMunicipalityId(m.id);
      if (wList[0]) {
        setWardNo(wList[0].wardNo);
        setWardArea(wList[0].area);
      }
    }
  }, [defaultCity, lockedCity]);

  useEffect(() => {
    if (prefillData) {
      if (prefillData.municipalityId) {
        const m = getMunicipalityById(prefillData.municipalityId);
        const wList = getWardsForMunicipality(m.id);
        setMunicipalityId(m.id);
        if (wList[0]) {
          setWardNo(wList[0].wardNo);
          setWardArea(wList[0].area);
        }
        setCoords({ lat: m.center[0], lng: m.center[1] });
      }
      if (prefillData.category) setCategory(prefillData.category);
      if (prefillData.amountPaid != null) setAmountPaid(String(prefillData.amountPaid));
      if (prefillData.officialRate != null) setOfficialRate(String(prefillData.officialRate));
      if (prefillData.description) setNote(prefillData.description);
    }
  }, [prefillData]);

  useEffect(() => {
    if (mapCenter?.[0] && mapCenter?.[1] && !gpsLocked) {
      setCoords({
        lat: Number(mapCenter[0].toFixed(6)),
        lng: Number(mapCenter[1].toFixed(6)),
      });
    }
  }, [mapCenter, gpsLocked]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleWardSelectionChange = (sel) => {
    if (sel.municipalityId) setMunicipalityId(sel.municipalityId);
    if (sel.wardNo) setWardNo(sel.wardNo);
    if (sel.wardArea) setWardArea(sel.wardArea);
    if (sel.coordinates) {
      setCoords({
        lat: Number(sel.coordinates.lat.toFixed(6)),
        lng: Number(sel.coordinates.lng.toFixed(6)),
      });
      setGpsLocked(true);
    }
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const NOTE_PLACEHOLDERS = {
    bn: 'বাংলায় আপনার সমস্যার বিবরণ লিখুন...',
    hi: 'हिन्दी में अपनी समस्या का विवरण लिखें...',
    en: 'Describe the issue in English...',
  };

  const handleSelectNoteLanguage = (lang) => {
    setNoteLang(lang);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!currentUser) {
      if (onRequireAuth) onRequireAuth();
      return;
    }

    if (!note.trim() && !photoFile) {
      setErrorMsg('Please enter a description (Bengali, Hindi, or English) or attach a site photo.');
      return;
    }

    setSubmitting(true);
    try {
      const muni = getMunicipalityById(lockedCity || municipalityId);
      const displayWard = `Ward ${wardNo} · ${wardArea}`;
      const numPaid = amountPaid !== '' ? Number(amountPaid) : null;
      const numOfficial = officialRate !== '' ? Number(officialRate) : null;
      const isOvercharged =
        category === 'parking_overcharge' &&
        (numPaid != null && numOfficial != null ? numPaid > numOfficial : true);

      const aiResult = await classifyCivicIssue({
        note: note.trim(),
        category,
        imageFile: photoFile,
        city: muni.city,
        ward: displayWard,
      });

      const created = await createCivicIssue({
        municipalityId: muni.id,
        municipalityName: muni.name,
        city: muni.city,
        state: muni.state,
        wardNo,
        wardArea,
        ward: displayWard,
        category,
        lat: coords.lat,
        lng: coords.lng,
        citizenNote: note.trim(),
        description: note.trim(),
        amountPaid: numPaid,
        officialRate: numOfficial,
        isOvercharged,
        citizenUid: currentUser?.uid,
        citizenName: currentUser?.name,
        photoFile,
        aiResult,
      });

      setAiFeedback({
        id: created.id,
        severity: created.severity,
        englishSummary: created.englishSummary,
        geohash: created.geohash,
        aiMode: created.aiMode,
      });

      setNote('');
      setAmountPaid('');
      setOfficialRate('');
      setPhotoFile(null);
      setPhotoPreview(null);
      if (onIssueCreated) onIssueCreated(created);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit civic complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`${
        isOpen ? 'fixed inset-x-0 bottom-0 z-40' : 'sticky bottom-0 z-30 mt-4'
      } pointer-events-none flex justify-center px-2 sm:px-4`}
    >
      <div className="pointer-events-auto w-full max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl shadow-2xl border border-slate-200/90 dark:border-slate-700/80 overflow-hidden transition-all duration-300">
        {/* Drawer Handle Header */}
        <div className="w-full px-4 sm:px-5 py-3 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (!currentUser && onRequireAuth) {
                onRequireAuth();
                return;
              }
              onToggle();
            }}
            className="flex-1 flex items-center gap-3 text-left cursor-pointer"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <div>
              <p className="text-sm font-display font-bold leading-tight">
                Report Civic Issue or Fare Overcharge
              </p>
              <p className="text-[11px] text-slate-300">
                All Wards + GPS + AI Triage
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!currentUser && onRequireAuth) {
                  onRequireAuth();
                  return;
                }
                onToggle();
              }}
              aria-label={isOpen ? 'Collapse drawer' : 'Expand drawer'}
              className="p-1.5 rounded-full hover:bg-slate-800 text-slate-300 cursor-pointer transition-colors"
            >
              {isOpen ? (
                <ChevronDown className="w-5 h-5 text-slate-300" />
              ) : (
                <ChevronUp className="w-5 h-5 text-emerald-400" />
              )}
            </button>
            {isOpen && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close report drawer"
                className="p-1.5 rounded-full hover:bg-slate-800 text-slate-300 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Expandable Drawer Body */}
        {isOpen && (
          <form
            onSubmit={handleSubmit}
            className="p-4 sm:p-5 max-h-[72vh] overflow-y-auto space-y-4 bg-white dark:bg-slate-900"
          >
            {aiFeedback && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    Ticket {aiFeedback.id} Logged (Check My Reports)
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      aiFeedback.severity === 'critical'
                        ? 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-200'
                        : aiFeedback.severity === 'high'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200'
                    }`}
                  >
                    Severity: {aiFeedback.severity}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong>AI Summary:</strong> {aiFeedback.englishSummary}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  Mode:{' '}
                  {aiFeedback.aiMode === 'firebase_ai_logic'
                    ? 'Firebase AI Logic'
                    : 'Local AI Fallback'}
                </p>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Step 1: Cascading Searchable WardSelector + GPS Auto-Detect */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
              <WardSelector
                municipalityId={municipalityId}
                lockedMunicipalityId={lockedCity}
                wardNo={wardNo}
                wardArea={wardArea}
                onChange={handleWardSelectionChange}
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                </span>
              </div>
            </div>

            {/* Step 2: Category Pills */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                2. Issue Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {ISSUE_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-2.5 py-2 rounded-xl text-left border transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-500 text-white border-emerald-600 shadow-sm shadow-emerald-500/20'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      <p className="text-xs font-bold leading-tight">{cat.shortLabel}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Fare Fields for Parking Overcharge */}
            {category === 'parking_overcharge' && (
              <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-1">
                    Amount Paid (₹)
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-3.5 h-3.5 text-amber-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min="0"
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      placeholder="e.g., 50"
                      className="w-full pl-7 pr-3 py-1.5 text-xs font-bold rounded-xl border border-amber-200 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-1">
                    Official Rate (₹)
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-3.5 h-3.5 text-emerald-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min="0"
                      value={officialRate}
                      onChange={(e) => setOfficialRate(e.target.value)}
                      placeholder="e.g., 20"
                      className="w-full pl-7 pr-3 py-1.5 text-xs font-bold rounded-xl border border-amber-200 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Photo Upload + Multilingual Note */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-1 flex flex-col items-center justify-center p-3 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-emerald-400 bg-slate-50/70 dark:bg-slate-800/60 cursor-pointer transition-colors min-h-[112px]">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Issue preview"
                    className="w-full h-24 object-cover rounded-xl"
                  />
                ) : (
                  <div className="text-center space-y-1">
                    <Camera className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto" />
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Upload Photo
                    </p>
                    <p className="text-[10px] text-slate-400">Compressed Instant Save</p>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>

              <div className="sm:col-span-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    3. Note (বাংলা / हिन्दी / English)
                  </span>
                  <div className="flex items-center gap-1">
                    {[
                      { code: 'bn', label: 'বাংলা' },
                      { code: 'hi', label: 'हिन्दी' },
                      { code: 'en', label: 'EN' },
                    ].map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => handleSelectNoteLanguage(l.code)}
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border cursor-pointer transition-colors ${
                          noteLang === l.code
                            ? 'bg-slate-900 dark:bg-emerald-500 text-white border-slate-900 dark:border-emerald-500'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                        title={`Switch note language to ${l.label}`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={NOTE_PLACEHOLDERS[noteLang] || NOTE_PLACEHOLDERS.en}
                  className="w-full text-xs sm:text-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-display font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running AI Triage &amp; Saving Complaint...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit Civic Complaint
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
