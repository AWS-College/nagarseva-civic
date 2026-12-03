import { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, ChevronDown, Loader2, MapPin, Search, Check, Lock } from 'lucide-react';
import {
  MUNICIPALITIES,
  detectNearestMunicipalityAndWard,
  getMunicipalityById,
  getWardsForMunicipality,
} from '../data/wardsData';

export default function WardSelector({
  municipalityId = 'kolkata',
  lockedMunicipalityId = null,
  wardNo = null,
  wardArea = '',
  onChange,
  showGpsButton = true,
  compact = false,
}) {
  const effectiveLockedId = lockedMunicipalityId
    ? getMunicipalityById(lockedMunicipalityId).id
    : null;
  const activeMunicipality = useMemo(
    () => getMunicipalityById(effectiveLockedId || municipalityId),
    [effectiveLockedId, municipalityId]
  );
  const wards = useMemo(
    () => getWardsForMunicipality(activeMunicipality.id),
    [activeMunicipality.id]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsMessage, setGpsMessage] = useState('');
  const containerRef = useRef(null);

  // Sync display text when external wardNo/wardArea changes
  useEffect(() => {
    if (wardNo && wardArea) {
      setSearchQuery(`Ward ${wardNo} · ${wardArea}`);
    } else if (wardNo) {
      const matched = wards.find((w) => w.wardNo === Number(wardNo));
      setSearchQuery(matched ? `Ward ${matched.wardNo} · ${matched.area}` : `Ward ${wardNo}`);
    } else if (wardArea) {
      setSearchQuery(wardArea);
    } else {
      setSearchQuery('');
    }
  }, [wardNo, wardArea, wards]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredWards = useMemo(() => {
    const raw = searchQuery.trim().toLowerCase();
    // If input currently matches the selected label, show all wards when user opens dropdown
    const selectedLabel =
      wardNo && wardArea ? `ward ${wardNo} · ${wardArea}`.toLowerCase() : '';
    const q = raw === selectedLabel ? '' : raw.replace(/^ward\s*/i, '');

    if (!q) return wards;
    return wards.filter(
      (w) =>
        String(w.wardNo).includes(q) ||
        `ward ${w.wardNo}`.includes(raw) ||
        w.area.toLowerCase().includes(q)
    );
  }, [wards, searchQuery, wardNo, wardArea]);

  const handleMunicipalityChange = (nextId) => {
    if (effectiveLockedId) return;
    const m = getMunicipalityById(nextId);
    const nextWards = getWardsForMunicipality(m.id);
    const firstWard = nextWards[0] || { wardNo: 1, area: m.city };
    setSearchQuery(`Ward ${firstWard.wardNo} · ${firstWard.area}`);
    setDropdownOpen(false);
    if (onChange) {
      onChange({
        municipalityId: m.id,
        municipalityName: m.name,
        city: m.city,
        state: m.state,
        wardNo: firstWard.wardNo,
        wardArea: firstWard.area,
        coordinates: { lat: m.center[0], lng: m.center[1] },
      });
    }
  };

  const handleSelectWard = (w) => {
    setSearchQuery(`Ward ${w.wardNo} · ${w.area}`);
    setDropdownOpen(false);
    if (onChange) {
      onChange({
        municipalityId: activeMunicipality.id,
        municipalityName: activeMunicipality.name,
        city: activeMunicipality.city,
        state: activeMunicipality.state,
        wardNo: w.wardNo,
        wardArea: w.area,
      });
    }
  };

  const handleDetectLocation = () => {
    setGpsMessage('');
    if (!navigator.geolocation) {
      setGpsMessage('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const detected = detectNearestMunicipalityAndWard(lat, lng);
        const targetMuni = effectiveLockedId
          ? getMunicipalityById(effectiveLockedId)
          : detected.municipality;
        const targetWards = getWardsForMunicipality(targetMuni.id);
        const targetWard =
          effectiveLockedId && detected.municipality.id !== targetMuni.id
            ? targetWards[0] || { wardNo: 1, area: targetMuni.city }
            : detected.ward;

        setSearchQuery(`Ward ${targetWard.wardNo} · ${targetWard.area}`);
        setDropdownOpen(false);
        setGpsMessage(
          `GPS locked: ${targetMuni.shortCode} Ward ${targetWard.wardNo} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
        );
        setLocating(false);

        if (onChange) {
          onChange({
            municipalityId: targetMuni.id,
            municipalityName: targetMuni.name,
            city: targetMuni.city,
            state: targetMuni.state,
            wardNo: targetWard.wardNo,
            wardArea: targetWard.area,
            coordinates: { lat, lng },
          });
        }
      },
      () => {
        setLocating(false);
        setGpsMessage('Location permission denied. Please select your municipality & ward manually.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  return (
    <div ref={containerRef} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Municipality &amp; Ward Selection
        </span>
        {showGpsButton && (
          <button
            type="button"
            onClick={handleDetectLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/60 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Crosshair className="w-3 h-3" />
            )}
            {locating ? 'Detecting GPS...' : 'Detect My Location'}
          </button>
        )}
      </div>

      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-12'} gap-2`}>
        {/* Municipality Cascading Select */}
        <div className={compact ? '' : 'sm:col-span-5'}>
          <div className="relative">
            <select
              aria-label="Select Municipality"
              value={activeMunicipality.id}
              disabled={Boolean(effectiveLockedId)}
              onChange={(e) => handleMunicipalityChange(e.target.value)}
              className="w-full text-xs sm:text-sm font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
            >
              {MUNICIPALITIES.filter((m) => !effectiveLockedId || m.id === effectiveLockedId).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.shortName} · {getWardsForMunicipality(m.id).length} Wards
                </option>
              ))}
            </select>
            {effectiveLockedId && (
              <Lock className="w-3 h-3 text-emerald-500 absolute right-7 top-1/2 -translate-y-1/2 pointer-events-none" />
            )}
          </div>
        </div>

        {/* Searchable Ward Autocomplete Dropdown */}
        <div className={`relative ${compact ? '' : 'sm:col-span-7'}`}>
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder={`Search ${activeMunicipality.shortCode} ward # or area...`}
              className="w-full pl-8 pr-8 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              aria-label="Toggle ward list"
              className="absolute right-2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {dropdownOpen && (
            <div className="absolute z-50 left-0 right-0 mt-1.5 max-h-56 overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl divide-y divide-slate-100 dark:divide-slate-800">
              {filteredWards.length === 0 ? (
                <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400 text-center">
                  No wards matching “{searchQuery}” in {activeMunicipality.shortCode}.
                </div>
              ) : (
                filteredWards.map((w) => {
                  const isSelected = Number(wardNo) === w.wardNo;
                  return (
                    <button
                      key={w.wardNo}
                      type="button"
                      onClick={() => handleSelectWard(w)}
                      className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 font-bold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 mr-1.5">
                          Ward {w.wardNo}
                        </span>
                        · {w.area}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {gpsMessage && (
        <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
          <MapPin className="w-3 h-3 shrink-0" />
          <span>{gpsMessage}</span>
        </p>
      )}
    </div>
  );
}
