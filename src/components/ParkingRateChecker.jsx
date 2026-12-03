import { useEffect, useMemo, useState } from 'react';
import { AlertOctagon, Car, CheckCircle2, IndianRupee, ShieldAlert, Bike, Lock } from 'lucide-react';
import { MUNICIPALITIES, getMunicipalityById } from '../data/wardsData';

const DURATION_OPTIONS = [
  { hours: 1, label: 'Up to 1 hr' },
  { hours: 2, label: 'Up to 2 hrs' },
  { hours: 4, label: '3 – 4 hrs' },
  { hours: 8, label: '5 – 8 hrs' },
  { hours: 12, label: 'Full Day (8+ hrs)' },
];

export default function ParkingRateChecker({
  defaultMunicipalityId = 'kolkata',
  lockedMunicipalityId = null,
  onReportOvercharge,
}) {
  const effectiveLockedId = lockedMunicipalityId
    ? getMunicipalityById(lockedMunicipalityId).id
    : null;

  const [municipalityId, setMunicipalityId] = useState(
    effectiveLockedId || getMunicipalityById(defaultMunicipalityId).id
  );

  useEffect(() => {
    if (effectiveLockedId) {
      setMunicipalityId(effectiveLockedId);
    }
  }, [effectiveLockedId]);
  const [vehicleType, setVehicleType] = useState('2-wheeler');
  const [durationHours, setDurationHours] = useState(2);
  const [amountPaid, setAmountPaid] = useState('');

  const municipality = useMemo(
    () => getMunicipalityById(municipalityId),
    [municipalityId]
  );

  const slab = municipality.parkingSlabs[vehicleType];

  const officialRate = useMemo(() => {
    if (!slab) return 0;
    if (durationHours <= slab.baseHours) return slab.baseRate;
    const extraHours = durationHours - slab.baseHours;
    return Math.min(slab.maxDaily, slab.baseRate + extraHours * slab.extraPerHour);
  }, [slab, durationHours]);

  const numericPaid = Number(amountPaid);
  const hasInput = amountPaid !== '' && !Number.isNaN(numericPaid) && numericPaid > 0;
  const isOvercharged = hasInput && numericPaid > officialRate;
  const excessAmount = isOvercharged ? numericPaid - officialRate : 0;

  const handleReportClick = () => {
    if (!onReportOvercharge) return;
    const vehicleLabel = vehicleType === '2-wheeler' ? '2-Wheeler' : '4-Wheeler';
    onReportOvercharge({
      municipalityId: municipality.id,
      municipalityName: municipality.name,
      city: municipality.city,
      state: municipality.state,
      vehicleType,
      durationHours,
      amountPaid: numericPaid,
      officialRate,
      excessAmount,
      description: `Parking overcharge violation: Charged ₹${numericPaid} for ${vehicleLabel} (${durationHours} hr) instead of official ${municipality.shortCode} rate of ₹${officialRate} (excess ₹${excessAmount}).`,
    });
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-lg p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <IndianRupee className="w-3.5 h-3.5" />
            Instant Fare Accountability
          </div>
          <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            Parking Fee Overcharge Checker
          </h3>
        </div>
        <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 self-start sm:self-auto">
          {municipality.shortCode} Official Slab: {slab?.label}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Municipality */}
        <div>
          <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Municipality
            {effectiveLockedId && <Lock className="w-3 h-3 text-emerald-500" />}
          </label>
          <select
            value={municipality.id}
            disabled={Boolean(effectiveLockedId)}
            onChange={(e) => {
              if (!effectiveLockedId) setMunicipalityId(e.target.value);
            }}
            className="w-full text-xs sm:text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-75 disabled:cursor-not-allowed"
          >
            {MUNICIPALITIES.filter((m) => !effectiveLockedId || m.id === effectiveLockedId).map((m) => (
              <option key={m.id} value={m.id}>
                {m.shortName}
              </option>
            ))}
          </select>
        </div>

        {/* Vehicle Type */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Vehicle Type
          </label>
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setVehicleType('2-wheeler')}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                vehicleType === '2-wheeler'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Bike className="w-3.5 h-3.5" />
              2-Wheeler
            </button>
            <button
              type="button"
              onClick={() => setVehicleType('4-wheeler')}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                vehicleType === '4-wheeler'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              4-Wheeler
            </button>
          </div>
        </div>

        {/* Duration */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Parking Duration
          </label>
          <select
            value={durationHours}
            onChange={(e) => setDurationHours(Number(e.target.value))}
            className="w-full text-xs sm:text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          >
            {DURATION_OPTIONS.map((opt) => (
              <option key={opt.hours} value={opt.hours}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Amount Charged */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Amount Charged (₹)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
              ₹
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              placeholder={`Official: ₹${officialRate}`}
              className="w-full pl-7 pr-3 py-2 text-xs sm:text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
        </div>
      </div>

      {/* Comparison Output */}
      {isOvercharged ? (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/60 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-extrabold text-red-700 dark:text-red-300 uppercase tracking-wide">
                Overcharge Violation Detected (+₹{excessAmount} Excess)
              </p>
              <p className="text-xs text-red-800 dark:text-red-200">
                Official {municipality.shortCode} rate is{' '}
                <strong>₹{officialRate}</strong>, but attendant charged{' '}
                <strong>₹{numericPaid}</strong>.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReportClick}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/20 cursor-pointer shrink-0 transition-colors"
          >
            <AlertOctagon className="w-4 h-4" />
            Report This Overcharge
          </button>
        </div>
      ) : hasInput ? (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <p className="text-xs sm:text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              Fair Fare Verified — Charged ₹{numericPaid} is within the official{' '}
              {municipality.shortCode} slab of <strong>₹{officialRate}</strong>.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <span>
            Official {municipality.shortCode} Fee for{' '}
            <strong>{vehicleType === '2-wheeler' ? '2-Wheeler' : '4-Wheeler'}</strong> ({durationHours} hr):
          </span>
          <span className="font-display text-base font-extrabold text-emerald-600 dark:text-emerald-400">
            ₹{officialRate}
          </span>
        </div>
      )}
    </div>
  );
}
