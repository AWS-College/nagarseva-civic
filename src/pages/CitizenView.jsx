import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import {
  Droplets,
  AlertOctagon,
  Toilet,
  Car,
  CheckCircle2,
  MapPin,
  Clock,
  ShieldAlert,
  AlertTriangle,
  ClipboardList,
  Sparkles,
} from 'lucide-react';
import { CITIES, VERIFIED_AMENITIES } from '../data/seedData';
import {
  MapViewportController,
  createAmenityMarkerIcon,
  createIssueMarkerIcon,
} from '../components/MapHelpers';
import CitizenReportDrawer from '../components/CitizenReportDrawer';
import { useAuth } from '../context/AuthContext';
import { subscribeToCitizenIssues } from '../services/civicStore';

const TABS = [
  {
    id: 'amenities',
    label: 'Verified Washrooms & Official Parking Rates',
    shortLabel: 'Washrooms & Parking',
    icon: Toilet,
  },
  {
    id: 'report',
    label: 'Report Civic Issue',
    shortLabel: 'Report Issue',
    icon: AlertOctagon,
  },
  {
    id: 'monsoon',
    label: 'Monsoon Drain & Flood Watch',
    shortLabel: 'Monsoon Watch',
    icon: Droplets,
  },
  {
    id: 'my_reports',
    label: 'My Reports',
    shortLabel: 'My Reports',
    icon: ClipboardList,
  },
];

export default function CitizenView({ issues, selectedCity, onCityChange }) {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('amenities');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [myReports, setMyReports] = useState([]);

  useEffect(() => {
    if (!currentUser?.uid) return;
    const unsub = subscribeToCitizenIssues(
      currentUser.uid,
      (items) => setMyReports(items),
      (err) => console.error('My reports error:', err)
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [currentUser?.uid]);

  const cityConfig = useMemo(() => {
    return CITIES.find((c) => c.id === selectedCity) || CITIES[1];
  }, [selectedCity]);

  const filteredAmenities = useMemo(() => {
    if (selectedCity === 'all') return VERIFIED_AMENITIES;
    return VERIFIED_AMENITIES.filter((a) => a.city === selectedCity);
  }, [selectedCity]);

  const cityIssues = useMemo(() => {
    if (selectedCity === 'all') return issues;
    return issues.filter((i) => i.city === selectedCity);
  }, [issues, selectedCity]);

  const filteredIssues = useMemo(() => {
    if (activeTab === 'monsoon') {
      return cityIssues.filter(
        (i) => i.category === 'drain_chokepoint' || i.category === 'waterlogging'
      );
    }
    return cityIssues;
  }, [cityIssues, activeTab]);

  const stats = useMemo(() => {
    const openCount = cityIssues.filter((i) => i.status !== 'resolved').length;
    const criticalCount = cityIssues.filter(
      (i) => i.severity === 'critical' && i.status !== 'resolved'
    ).length;
    const monsoonCount = cityIssues.filter(
      (i) =>
        (i.category === 'drain_chokepoint' || i.category === 'waterlogging') &&
        i.status !== 'resolved'
    ).length;
    return {
      openCount,
      criticalCount,
      monsoonCount,
      myReportsCount: myReports.length,
      amenitiesCount: filteredAmenities.length,
    };
  }, [cityIssues, filteredAmenities, myReports]);

  const handleTabClick = (tabId, scrollToMap = false) => {
    setActiveTab(tabId);
    setDrawerOpen(tabId === 'report');
    if (scrollToMap) {
      const el = document.getElementById('civic-map-section');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="flex flex-col bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      {/* 1. Citizen Civic Overview Dashboard */}
      <section className="relative bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white overflow-hidden">
        <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_top_right,_#10b981_0%,_transparent_55%)]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-7 pb-10 sm:py-9 relative z-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Welcome, {currentUser?.name} · {currentUser?.ward || cityConfig.name}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Safe City Map &{' '}
                <span className="text-emerald-400">Citizen Civic Desk</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Explore verified washrooms & official parking rates, monitor monsoon drain
                chokepoints, raise complaints in Bengali, Hindi, or English, and track your
                submitted tickets in real time.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleTabClick('report', true)}
                className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold px-5 py-2.5 rounded-full shadow-lg shadow-emerald-500/25 transition-all cursor-pointer"
              >
                <AlertOctagon className="w-4 h-4" />
                Raise Complaint
              </button>
              <button
                type="button"
                onClick={() => handleTabClick('my_reports', true)}
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-full transition-all cursor-pointer"
              >
                <ClipboardList className="w-4 h-4 text-emerald-400" />
                My Reports ({stats.myReportsCount})
              </button>
            </div>
          </div>

          {/* 4 Citizen Dashboard KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => handleTabClick('amenities', true)}
              className="text-left bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white rounded-2xl p-4 shadow-lg border border-white/20 dark:border-slate-800 hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center">
                  <Toilet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Map →
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold mt-3">{stats.amenitiesCount}</p>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Washrooms & Parking
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Official municipal ₹ rates
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleTabClick('monsoon', true)}
              className="text-left bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white rounded-2xl p-4 shadow-lg border border-white/20 dark:border-slate-800 hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center">
                  <Droplets className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Watch →
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold mt-3">{stats.monsoonCount}</p>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Monsoon Chokepoints
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Drain & flood alerts
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleTabClick('report', true)}
              className="text-left bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white rounded-2xl p-4 shadow-lg border border-white/20 dark:border-slate-800 hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-500/15 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                  Report →
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold mt-3">{stats.criticalCount}</p>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Critical Hazards
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {stats.openCount} active city issues
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleTabClick('my_reports', true)}
              className="text-left bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white rounded-2xl p-4 shadow-lg border border-white/20 dark:border-slate-800 hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center">
                  <ClipboardList className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Track →
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold mt-3">{stats.myReportsCount}</p>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                My Submitted Reports
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Live status & After-photos
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Interactive Map / My Reports Section */}
      <section
        id="civic-map-section"
        className="relative w-full min-h-[540px] bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800"
      >
        {/* Top Filter Tabs */}
        <div className="sticky top-[88px] sm:top-[96px] z-20 px-3 sm:px-6 pt-3 pointer-events-none">
          <div className="max-w-6xl mx-auto space-y-2.5">
            <div className="pointer-events-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-1.5 rounded-2xl shadow-lg border border-slate-200/90 dark:border-slate-700/90 grid grid-cols-2 md:grid-cols-4 gap-1.5">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleTabClick(tab.id, false)}
                    className={`flex items-center justify-center gap-2 px-2.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    />
                    <span className="hidden lg:inline truncate">{tab.label}</span>
                    <span className="lg:hidden truncate">{tab.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {activeTab !== 'my_reports' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-1">
                  {CITIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onCityChange(c.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer shadow-xs ${
                        selectedCity === c.id
                          ? 'bg-slate-900 dark:bg-emerald-500 text-white border-slate-900 dark:border-emerald-500'
                          : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {c.id === 'all' ? 'All WB·BR·JH' : c.id}
                    </button>
                  ))}
                </div>

                {activeTab === 'monsoon' && (
                  <div className="pointer-events-auto bg-slate-900/95 text-white px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 shadow-lg">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                    <span>{stats.monsoonCount} Active Drain/Flood Chokepoints</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* My Reports Tab (Scoped to citizenUid == currentUser.uid) */}
        {activeTab === 'my_reports' ? (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  My Submitted Civic Reports
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live updates from your Municipal Ward Officer (scoped to your account).
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleTabClick('report', false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer self-start"
              >
                <AlertOctagon className="w-3.5 h-3.5" />
                New Complaint
              </button>
            </div>

            {myReports.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
                <ClipboardList className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="font-display font-bold text-slate-800 dark:text-white">
                  No reports submitted yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  When you submit a civic issue under “Report Civic Issue”, it will appear here
                  with live status updates and the officer’s After-resolution photo.
                </p>
                <button
                  type="button"
                  onClick={() => handleTabClick('report', false)}
                  className="px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  Raise Your First Complaint
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myReports.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                        {ticket.id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                            ticket.status === 'resolved'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                              : ticket.status === 'in_progress'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {ticket.status === 'in_progress' ? 'In Progress' : ticket.status}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            ticket.severity === 'critical'
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-200'
                              : ticket.severity === 'high'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200'
                          }`}
                        >
                          {ticket.severity}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {ticket.englishSummary}
                    </p>

                    {ticket.citizenNote && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl">
                        “{ticket.citizenNote}”
                      </p>
                    )}

                    {/* Before & Officer's After Resolution Photo */}
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          Your Photo (Before)
                        </span>
                        {ticket.photoUrl ? (
                          <img
                            src={ticket.photoUrl}
                            alt="Before"
                            className="w-full h-28 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <div className="w-full h-28 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[11px] text-slate-400">
                            No photo attached
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                          Officer Proof (After)
                        </span>
                        {ticket.afterPhotoUrl ? (
                          <img
                            src={ticket.afterPhotoUrl}
                            alt="After resolution"
                            className="w-full h-28 object-cover rounded-xl border border-emerald-300 dark:border-emerald-700"
                          />
                        ) : (
                          <div className="w-full h-28 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-center px-2 text-[11px] text-slate-400">
                            Awaiting ward officer resolution
                          </div>
                        )}
                      </div>
                    </div>

                    {ticket.resolutionNote && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Officer Note:</strong> {ticket.resolutionNote}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-emerald-500" />
                        {ticket.ward} · {ticket.city}
                      </span>
                      <span className="font-mono">#{ticket.geohash?.slice(0, 7)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Interactive OpenStreetMap */
          <div className="w-full h-[74vh] min-h-[480px] -mt-20 sm:-mt-24">
            <MapContainer
              center={cityConfig.center}
              zoom={cityConfig.zoom}
              className="w-full h-full"
              zoomControl={false}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapViewportController center={cityConfig.center} zoom={cityConfig.zoom} />

              {activeTab === 'amenities' &&
                filteredAmenities.map((item) => (
                  <Marker
                    key={item.id}
                    position={[item.lat, item.lng]}
                    icon={createAmenityMarkerIcon(item.type)}
                  >
                    <Popup>
                      <div className="p-3.5 space-y-2 bg-white dark:bg-slate-900">
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              item.type === 'parking'
                                ? 'bg-slate-900 text-white dark:bg-slate-700'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                            }`}
                          >
                            {item.type === 'parking' ? (
                              <Car className="w-3 h-3" />
                            ) : (
                              <Toilet className="w-3 h-3" />
                            )}
                            {item.type === 'parking' ? 'Official Parking' : 'Verified Washroom'}
                          </span>
                          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" /> {item.cleanlinessScore}/5
                          </span>
                        </div>

                        <div>
                          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white leading-snug">
                            {item.name}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.ward} · {item.city}, {item.state}
                          </p>
                        </div>

                        <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                          {item.rateLabel}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {item.hours}
                          </span>
                          <span className="font-mono text-[10px]">#{item.geohash.slice(0, 7)}</span>
                        </div>

                        {item.type === 'parking' && (
                          <button
                            type="button"
                            onClick={() => handleTabClick('report', false)}
                            className="w-full py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            Flag Overcharge Here
                          </button>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                ))}

              {(activeTab === 'report' || activeTab === 'monsoon') &&
                filteredIssues.map((issue) => (
                  <Marker
                    key={issue.id}
                    position={[issue.lat, issue.lng]}
                    icon={createIssueMarkerIcon(issue.severity, issue.status)}
                  >
                    <Popup>
                      <div className="bg-white dark:bg-slate-900 overflow-hidden">
                        {issue.photoUrl && (
                          <img
                            src={issue.photoUrl}
                            alt={issue.englishSummary}
                            className="w-full h-28 object-cover"
                          />
                        )}
                        <div className="p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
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
                            <span className="text-[10px] font-mono text-slate-400">
                              #{issue.geohash?.slice(0, 7)}
                            </span>
                          </div>

                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            {issue.englishSummary}
                          </p>

                          {issue.citizenNote && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-700">
                              “{issue.citizenNote}”
                            </p>
                          )}

                          <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-1">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              {issue.ward}
                            </span>
                            <span className="uppercase font-semibold">{issue.status}</span>
                          </div>
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                ))}
            </MapContainer>
          </div>
        )}

        {/* Bottom Report Drawer */}
        <CitizenReportDrawer
          isOpen={drawerOpen}
          onToggle={() => setDrawerOpen((prev) => !prev)}
          onClose={() => setDrawerOpen(false)}
          defaultCity={selectedCity}
          mapCenter={cityConfig.center}
          onIssueCreated={() => setActiveTab('my_reports')}
        />
      </section>
    </div>
  );
}
