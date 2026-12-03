import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Polygon, Popup, TileLayer } from 'react-leaflet';
import {
  CheckCircle2,
  Droplets,
  Filter,
  IndianRupee,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { CITIES, ISSUE_CATEGORIES } from '../data/seedData';
import { MUNICIPALITIES, getMunicipalityById, getWardsForMunicipality } from '../data/wardsData';
import { MapViewportController, createIssueMarkerIcon } from '../components/MapHelpers';
import ResolveTicketModal from '../components/ResolveTicketModal';
import { subscribeToParkingAudits, updateIssueStatus } from '../services/civicStore';
import { useAuth } from '../context/AuthContext';

export default function OfficerDashboard({ issues, selectedCity }) {
  const { currentUser } = useAuth();
  const [cityFilter, setCityFilter] = useState(() =>
    currentUser?.city ? getMunicipalityById(currentUser.city).id : 'all'
  );
  const [severityFilter, setSeverityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [wardFilter, setWardFilter] = useState('all');
  const [overchargedOnly, setOverchargedOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState('active');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [resolvingIssue, setResolvingIssue] = useState(null);
  const [parkingAudits, setParkingAudits] = useState([]);

  useEffect(() => {
    const unsub = subscribeToParkingAudits(
      (items) => setParkingAudits(items),
      (err) => console.error('Parking audits error:', err)
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  useEffect(() => {
    if (currentUser?.city) {
      setCityFilter(getMunicipalityById(currentUser.city).id);
    }
  }, [currentUser?.city]);

  const activeMunicipality = useMemo(
    () =>
      getMunicipalityById(
        currentUser?.city || (cityFilter !== 'all' ? cityFilter : selectedCity) || 'Haldia'
      ),
    [currentUser?.city, cityFilter, selectedCity]
  );

  const cityScopedIssues = useMemo(() => {
    if (!currentUser?.city && cityFilter === 'all') return issues;
    return issues.filter(
      (i) =>
        i.city === activeMunicipality.city ||
        i.municipalityId === activeMunicipality.id
    );
  }, [issues, activeMunicipality, currentUser?.city, cityFilter]);

  const cityScopedAudits = useMemo(() => {
    if (!currentUser?.city && cityFilter === 'all') return parkingAudits;
    return parkingAudits.filter(
      (a) =>
        a.municipalityId === activeMunicipality.id ||
        a.city === activeMunicipality.city
    );
  }, [parkingAudits, activeMunicipality, currentUser?.city, cityFilter]);

  const kpis = useMemo(() => {
    const activeFloodHotspots = cityScopedIssues.filter(
      (i) =>
        (i.category === 'drain_chokepoint' || i.category === 'waterlogging') &&
        i.status !== 'resolved'
    ).length;

    const overchargedComplaints = cityScopedIssues.filter(
      (i) => i.isOvercharged && i.status !== 'resolved'
    ).length;
    const overchargedAudits = cityScopedAudits.filter((a) => a.isOvercharged).length;
    const parkingOverchargesFlagged = overchargedComplaints + overchargedAudits;

    const resolvedTickets = cityScopedIssues.filter((i) => i.status === 'resolved');
    const verifiedFixes = resolvedTickets.length;
    const aiVerifiedCount = resolvedTickets.filter((i) => i.aiVerifiedResolution).length;

    return { activeFloodHotspots, parkingOverchargesFlagged, verifiedFixes, aiVerifiedCount };
  }, [cityScopedIssues, cityScopedAudits]);

  const availableWards = useMemo(() => {
    return getWardsForMunicipality(activeMunicipality.id);
  }, [activeMunicipality]);

  const filteredQueue = useMemo(() => {
    return cityScopedIssues.filter((issue) => {
      if (statusFilter === 'active' && issue.status === 'resolved') return false;
      if (statusFilter === 'resolved' && issue.status !== 'resolved') return false;
      if (severityFilter !== 'all' && issue.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
      if (wardFilter !== 'all' && String(issue.wardNo) !== String(wardFilter)) return false;
      if (overchargedOnly && !issue.isOvercharged) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = `${issue.id} ${issue.ward} ${issue.wardNo || ''} ${issue.wardArea || ''} ${issue.city} ${issue.englishSummary} ${issue.citizenNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cityScopedIssues, statusFilter, severityFilter, categoryFilter, wardFilter, overchargedOnly, searchTerm]);

  const mapFocus = useMemo(() => {
    if (selectedIssueId) {
      const found = cityScopedIssues.find((i) => i.id === selectedIssueId);
      if (found) return { center: [found.lat, found.lng], zoom: 15 };
    }
    return { center: activeMunicipality.center, zoom: activeMunicipality.zoom };
  }, [selectedIssueId, cityScopedIssues, activeMunicipality]);

  const selectedMuniBoundary = useMemo(() => {
    return activeMunicipality.boundaryPolygon || null;
  }, [activeMunicipality]);

  return (
    <div className="min-h-[calc(100vh-92px)] bg-slate-50/80 dark:bg-slate-950 pb-12 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Operations Header (Single locked municipality in top navbar; no duplicate dropdown or seed button) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Real-Time Municipal Triage
            </div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Ward Officer Operations Console
            </h1>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 self-start md:self-auto">
            <Lock className="w-3.5 h-3.5 text-emerald-500" />
            <span>{activeMunicipality.name}</span>
          </div>
        </div>

        {/* 3 Live KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Active Flood Hotspots
              </p>
              <p className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                {kpis.activeFloodHotspots}
              </p>
              <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                Waterlogging &amp; drain watch
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-100 dark:border-amber-500/20 flex items-center justify-center">
              <Droplets className="w-6 h-6 text-amber-500" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Parking Overcharges Flagged
              </p>
              <p className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                {kpis.parkingOverchargesFlagged}
              </p>
              <p className="text-[11px] text-red-600 dark:text-red-400 font-medium mt-0.5">
                Vigilance fare violations
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-500/15 border border-red-100 dark:border-red-500/20 flex items-center justify-center">
              <IndianRupee className="w-6 h-6 text-red-500" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Verified Fixes
              </p>
              <p className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                {kpis.verifiedFixes}
              </p>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                {kpis.aiVerifiedCount} AI-verified clear
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-100 dark:border-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            </div>
          </div>
        </div>

        {/* Split Operations Grid: Live Severity Map + Filterable Triage Queue */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Live Leaflet Map Color-Coded by Severity */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col min-h-[420px] lg:h-[600px]">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Live Ward Severity Map ({filteredQueue.length} pins)
              </span>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Critical
                </span>
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> High
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Normal
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Resolved
                </span>
              </div>
            </div>

            <div className="flex-1 relative">
              <MapContainer
                center={mapFocus.center}
                zoom={mapFocus.zoom}
                className="w-full h-full min-h-[360px]"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapViewportController center={mapFocus.center} zoom={mapFocus.zoom} />

                {selectedMuniBoundary && (
                  <Polygon
                    positions={selectedMuniBoundary}
                    pathOptions={{
                      color: '#10b981',
                      weight: 2.5,
                      fillColor: '#10b981',
                      fillOpacity: 0.1,
                      dashArray: '6 4',
                    }}
                  />
                )}

                {filteredQueue.map((issue) => (
                  <Marker
                    key={issue.id}
                    position={[issue.lat, issue.lng]}
                    icon={createIssueMarkerIcon(
                      issue.severity,
                      issue.status,
                      selectedIssueId === issue.id
                    )}
                    eventHandlers={{
                      click: () => setSelectedIssueId(issue.id),
                    }}
                  >
                    <Popup>
                      <div className="p-3 space-y-2 bg-white dark:bg-slate-900">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                            {issue.id}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              issue.status === 'resolved'
                                ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                : issue.severity === 'critical'
                                ? 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-200'
                                : issue.severity === 'high'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200'
                            }`}
                          >
                            {issue.status === 'resolved' ? 'Resolved' : issue.severity}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {issue.englishSummary}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {issue.ward}
                        </p>
                        {issue.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={() => setResolvingIssue(issue)}
                            className="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Resolve Ticket
                          </button>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          </div>

          {/* Filterable Triage Queue */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col lg:h-[600px] overflow-hidden">
            {/* Queue Filters */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <Filter className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Triage Queue</span>
                </div>
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  {[
                    { id: 'active', label: 'Open' },
                    { id: 'resolved', label: 'Resolved' },
                    { id: 'all', label: 'All' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStatusFilter(s.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                        statusFilter === s.id
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search ward or note..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>

                <select
                  aria-label="Filter by City"
                  value={cityFilter}
                  onChange={(e) => {
                    setCityFilter(e.target.value);
                    setWardFilter('all');
                  }}
                  disabled={Boolean(currentUser?.city)}
                  className="text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-700 dark:text-slate-200 disabled:opacity-70"
                >
                  {!currentUser?.city && <option value="all">All Cities</option>}
                  {MUNICIPALITIES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.shortName}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Issue Type"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-700 dark:text-slate-200"
                >
                  <option value="all">All Issue Types</option>
                  {ISSUE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Ward Number"
                  value={wardFilter}
                  onChange={(e) => setWardFilter(e.target.value)}
                  disabled={availableWards.length === 0}
                  className="text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-700 dark:text-slate-200 disabled:opacity-50"
                >
                  <option value="all">
                    {availableWards.length > 0 ? `All Wards (${availableWards.length})` : 'Select City for Wards'}
                  </option>
                  {availableWards.map((w) => (
                    <option key={w.wardNo} value={w.wardNo}>
                      Ward {w.wardNo} · {w.area.split('·')[0].trim()}
                    </option>
                  ))}
                </select>

                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                  className="text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-700 dark:text-slate-200"
                >
                  <option value="all">All Severities</option>
                  <option value="critical">Critical Only</option>
                  <option value="high">High Only</option>
                  <option value="normal">Normal Only</option>
                </select>

                <button
                  type="button"
                  onClick={() => setOverchargedOnly((prev) => !prev)}
                  className={`inline-flex items-center justify-center gap-1.5 text-xs font-bold rounded-xl px-2.5 py-1.5 border transition-colors cursor-pointer ${
                    overchargedOnly
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <IndianRupee className="w-3.5 h-3.5" />
                  <span>Overcharged Only</span>
                </button>
              </div>
            </div>

            {/* Scrollable Queue List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {filteredQueue.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 mb-2" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    No matching tickets
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Try adjusting your filters or seed Kolkata & Haldia ward data.
                  </p>
                </div>
              ) : (
                filteredQueue.map((issue) => {
                  const isSelected = selectedIssueId === issue.id;
                  return (
                    <div
                      key={issue.id}
                      onClick={() => setSelectedIssueId(issue.id)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-400 shadow-xs'
                          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {issue.photoUrl && (
                          <img
                            src={issue.photoUrl}
                            alt="Issue"
                            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                          />
                        )}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                  issue.status === 'resolved'
                                    ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                    : issue.severity === 'critical'
                                    ? 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-200'
                                    : issue.severity === 'high'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200'
                                }`}
                              >
                                {issue.status === 'resolved' ? 'Resolved' : issue.severity}
                              </span>
                              <span className="text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full">
                                {issue.category.replace('_', ' ')}
                              </span>
                              {issue.isOvercharged && issue.amountPaid != null && (
                                <span className="text-[10px] font-bold bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 px-2 py-0.5 rounded-full">
                                  Paid ₹{issue.amountPaid} (Official ₹{issue.officialRate ?? '—'})
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              #{issue.geohash?.slice(0, 7)}
                            </span>
                          </div>

                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            {issue.englishSummary}
                          </p>

                          {issue.citizenNote && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                              “{issue.citizenNote}”
                            </p>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              <MapPin className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              {issue.ward} · {issue.city}
                            </span>

                            <div
                              className="flex items-center gap-1.5 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {(issue.status === 'pending' || issue.status === 'open') && (
                                <button
                                  type="button"
                                  onClick={() => updateIssueStatus(issue.id, 'in_progress', issue.docId)}
                                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Wrench className="w-3 h-3" />
                                  Dispatch
                                </button>
                              )}
                              {issue.status !== 'resolved' ? (
                                <button
                                  type="button"
                                  onClick={() => setResolvingIssue(issue)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Resolve
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                  {issue.aiVerifiedResolution ? (
                                    <>
                                      <ShieldCheck className="w-3.5 h-3.5" /> AI Verified Clear
                                    </>
                                  ) : (
                                    <>
                                      <Sparkles className="w-3 h-3" /> Verified
                                    </>
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Resolve Ticket Modal requiring 'After' photo */}
      <ResolveTicketModal
        issue={resolvingIssue}
        onClose={() => setResolvingIssue(null)}
        onResolved={() => setResolvingIssue(null)}
      />
    </div>
  );
}
