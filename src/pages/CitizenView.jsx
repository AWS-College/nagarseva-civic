import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, Marker, Polygon, Polyline, Popup, TileLayer } from 'react-leaflet';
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
  Crosshair,
  Navigation,
  ExternalLink,
  X,
  Lock,
  Loader2,
} from 'lucide-react';
import { CITIES, ISSUE_CATEGORIES, VERIFIED_AMENITIES } from '../data/seedData';
import {
  MapViewportController,
  RouteBoundsController,
  createAmenityMarkerIcon,
  createIssueMarkerIcon,
  createUserLocationMarkerIcon,
} from '../components/MapHelpers';
import CitizenReportDrawer from '../components/CitizenReportDrawer';
import NagarLensAIScanner from '../components/NagarLensAIScanner';
import { getMunicipalityById, getWardsForMunicipality } from '../data/wardsData';
import { useAuth } from '../context/AuthContext';
import { subscribeToCitizenIssues } from '../services/civicStore';
import { calculateRoute, fetchNearbyAmenities } from '../services/googleMapsService';

const TABS = [
  {
    id: 'amenities',
    label: 'Washrooms & Parking',
    shortLabel: 'Amenities',
    icon: Toilet,
  },
  {
    id: 'report',
    label: 'Report Civic Issue',
    shortLabel: 'Report',
    icon: AlertOctagon,
  },
  {
    id: 'monsoon',
    label: 'Monsoon Watch',
    shortLabel: 'Monsoon',
    icon: Droplets,
  },
  {
    id: 'my_reports',
    label: 'My Reports',
    shortLabel: 'My Reports',
    icon: ClipboardList,
  },
  {
    id: 'verified_fixes',
    label: 'Verified Fixes',
    shortLabel: 'Verified',
    icon: CheckCircle2,
  },
];

export default function CitizenView({ issues, selectedCity, onCityChange, lockedCity = null }) {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('amenities');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [myReports, setMyReports] = useState([]);
  const [prefillData, setPrefillData] = useState(null);
  const [wardFilter, setWardFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [userLocation, setUserLocation] = useState(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState('');
  const [googleAmenities, setGoogleAmenities] = useState([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [activeRoute, setActiveRoute] = useState(null);
  const [routingToId, setRoutingToId] = useState(null);
  const [mapFocusOverride, setMapFocusOverride] = useState(null);
  const [isRedirectingToAuth, setIsRedirectingToAuth] = useState(false);
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const requireAuth = (reason = 'Sign in or register to submit civic reports and track your tickets.') => {
    if (isRedirectingToAuth) return;
    setIsRedirectingToAuth(true);
    redirectTimerRef.current = setTimeout(() => {
      navigate('/login', { state: { from: '/citizen', reason } });
    }, 240);
  };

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

  const mapViewport = useMemo(() => {
    if (mapFocusOverride) return mapFocusOverride;
    return { center: cityConfig.center, zoom: cityConfig.zoom };
  }, [mapFocusOverride, cityConfig]);

  const selectedMuniBoundary = useMemo(() => {
    if (selectedCity === 'all') return null;
    return getMunicipalityById(selectedCity)?.boundaryPolygon || null;
  }, [selectedCity]);

  // Dynamically fetch Google Maps Places washrooms & parking lots (with clean fallback)
  useEffect(() => {
    if (activeTab !== 'amenities') return;
    let cancelled = false;
    const centerLat = userLocation?.lat ?? cityConfig.center[0];
    const centerLng = userLocation?.lng ?? cityConfig.center[1];
    const muni = getMunicipalityById(selectedCity === 'all' ? 'kolkata' : selectedCity);

    setLoadingPlaces(true);
    fetchNearbyAmenities({
      lat: centerLat,
      lng: centerLng,
      city: muni.city,
      state: muni.state,
      municipalityName: muni.name,
    })
      .then((places) => {
        if (!cancelled) setGoogleAmenities(places);
      })
      .finally(() => {
        if (!cancelled) setLoadingPlaces(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedCity, userLocation, cityConfig.center]);

  const filteredAmenities = useMemo(() => {
    const base =
      selectedCity === 'all'
        ? VERIFIED_AMENITIES
        : VERIFIED_AMENITIES.filter((a) => a.city === selectedCity);
    const merged = [...base];
    const existingNames = new Set(base.map((b) => b.name.toLowerCase()));
    for (const gp of googleAmenities) {
      if (!existingNames.has(gp.name.toLowerCase())) {
        merged.push(gp);
      }
    }
    return merged;
  }, [selectedCity, googleAmenities]);

  const cityIssues = useMemo(() => {
    if (selectedCity === 'all') return issues;
    return issues.filter((i) => i.city === selectedCity);
  }, [issues, selectedCity]);

  const availableWards = useMemo(() => {
    if (selectedCity === 'all') return [];
    const m = getMunicipalityById(selectedCity);
    return getWardsForMunicipality(m.id);
  }, [selectedCity]);

  const filteredIssues = useMemo(() => {
    return cityIssues.filter((i) => {
      if (activeTab === 'monsoon') {
        if (i.category !== 'drain_chokepoint' && i.category !== 'waterlogging') return false;
      } else if (categoryFilter !== 'all' && i.category !== categoryFilter) {
        return false;
      }
      if (wardFilter !== 'all' && String(i.wardNo) !== String(wardFilter)) {
        return false;
      }
      return true;
    });
  }, [cityIssues, activeTab, categoryFilter, wardFilter]);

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
    if ((tabId === 'report' || tabId === 'my_reports') && !currentUser) {
      const reason =
        tabId === 'report'
          ? 'Sign in or register to report a civic issue or fare overcharge.'
          : 'Sign in or register to view your submitted reports and resolution updates.';
      requireAuth(reason);
      return;
    }
    setActiveTab(tabId);
    setDrawerOpen(tabId === 'report');
    if (scrollToMap) {
      const el = document.getElementById('civic-map-section');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleReportOvercharge = (data) => {
    if (!currentUser) {
      requireAuth('Sign in or register to report a parking fare overcharge.');
      return;
    }
    setPrefillData({ ...data, category: 'parking_overcharge', _ts: Date.now() });
    setActiveTab('report');
    setDrawerOpen(true);
    const el = document.getElementById('civic-map-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleLocateMe = () => {
    setGpsStatusMsg('');
    if (!navigator.geolocation) {
      setGpsStatusMsg('Geolocation is not supported by your browser.');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setUserLocation(loc);
        setMapFocusOverride({ center: [loc.lat, loc.lng], zoom: 14 });
        setGpsStatusMsg(`Located: ${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`);
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setGpsStatusMsg('Location permission denied. Enable GPS to center on your position.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleViewRoute = async (amenity) => {
    setRoutingToId(amenity.id);

    const computeWithOrigin = async (origin) => {
      try {
        const route = await calculateRoute({
          originLat: origin.lat,
          originLng: origin.lng,
          destLat: amenity.lat,
          destLng: amenity.lng,
        });
        setActiveRoute({
          ...route,
          destName: amenity.name,
          destType: amenity.type,
        });
        const midLat = (Number(origin.lat) + Number(amenity.lat)) / 2;
        const midLng = (Number(origin.lng) + Number(amenity.lng)) / 2;
        setMapFocusOverride({ center: [midLat, midLng], zoom: 13 });
      } catch (err) {
        console.error('Route calculation error:', err);
      } finally {
        setRoutingToId(null);
      }
    };

    if (userLocation) {
      await computeWithOrigin(userLocation);
      return;
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const loc = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          };
          setUserLocation(loc);
          await computeWithOrigin(loc);
        },
        async () => {
          await computeWithOrigin({
            lat: cityConfig.center[0],
            lng: cityConfig.center[1],
          });
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      await computeWithOrigin({
        lat: cityConfig.center[0],
        lng: cityConfig.center[1],
      });
    }
  };

  return (
    <div
      className={`flex flex-col bg-slate-50 dark:bg-slate-950 transition-all duration-250 ease-out ${
        isRedirectingToAuth ? 'opacity-0 -translate-y-2 pointer-events-none' : 'opacity-100 translate-y-0 animate-page-enter'
      }`}
    >
      {/* 1. Citizen Civic Overview Dashboard */}
      <section className="relative bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white overflow-hidden">
        <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_top_right,_#10b981_0%,_transparent_55%)]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-7 pb-10 sm:py-9 relative z-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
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

      {/* Unified Nagar Lens AI Scanner (Two-Tab Submission Hub) */}
      <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 -mt-4 mb-5 relative z-10">
        <div id="ai-scanner-hub">
          <NagarLensAIScanner
            selectedCity={selectedCity}
            lockedCity={lockedCity}
            onRequireAuth={requireAuth}
            onComplaintSubmitted={() => {
              if (currentUser) setActiveTab('my_reports');
            }}
          />
        </div>
      </section>

      {/* 2. Interactive Map / My Reports Section */}
      <section
        id="civic-map-section"
        className="relative w-full min-h-[540px] bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800"
      >
        {/* Top Filter Tabs */}
        <div className="sticky top-[72px] sm:top-[76px] z-20 px-3 sm:px-6 pt-3 pointer-events-none">
          <div className="max-w-6xl mx-auto space-y-2.5">
            <div className="pointer-events-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-1.5 rounded-2xl shadow-lg border border-slate-200/90 dark:border-slate-700/90 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleTabClick(tab.id, false)}
                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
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
                    <span className="hidden lg:inline">{tab.label}</span>
                    <span className="lg:hidden">{tab.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {activeTab !== 'my_reports' && activeTab !== 'verified_fixes' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-1">
                  {lockedCity ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-900 dark:bg-emerald-500 text-white border border-slate-900 dark:border-emerald-500 shadow-xs">
                      <Lock className="w-3 h-3" />
                      {lockedCity} (Locked Jurisdiction)
                    </span>
                  ) : (
                    CITIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setWardFilter('all');
                          setMapFocusOverride(null);
                          onCityChange(c.id);
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer shadow-xs ${
                          selectedCity === c.id
                            ? 'bg-slate-900 dark:bg-emerald-500 text-white border-slate-900 dark:border-emerald-500'
                            : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        {c.id === 'all' ? 'All Municipalities' : c.id}
                      </button>
                    ))
                  )}
                </div>

                {activeTab === 'amenities' && (
                  <div className="pointer-events-auto flex items-center gap-2">
                    {loadingPlaces && (
                      <span className="text-[11px] font-semibold bg-white/95 dark:bg-slate-900/95 text-slate-600 dark:text-slate-300 px-2.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1 shadow-xs">
                        <Loader2 className="w-3 h-3 animate-spin text-emerald-500" />
                        Places
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleLocateMe}
                      disabled={locatingGps}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 cursor-pointer transition-colors disabled:opacity-60"
                    >
                      {locatingGps ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Crosshair className="w-3.5 h-3.5" />
                      )}
                      {locatingGps ? 'Locating...' : 'Locate Me / Current Location'}
                    </button>
                  </div>
                )}

                {(activeTab === 'report' || activeTab === 'monsoon') && (
                  <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
                    {availableWards.length > 0 && (
                      <select
                        aria-label="Filter by Ward"
                        value={wardFilter}
                        onChange={(e) => setWardFilter(e.target.value)}
                        className="text-xs font-semibold bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-full px-3 py-1.5 text-slate-700 dark:text-slate-200 shadow-xs"
                      >
                        <option value="all">All Wards ({availableWards.length})</option>
                        {availableWards.map((w) => (
                          <option key={w.wardNo} value={w.wardNo}>
                            Ward {w.wardNo} · {w.area.split('·')[0].trim()}
                          </option>
                        ))}
                      </select>
                    )}
                    {activeTab === 'report' && (
                      <select
                        aria-label="Filter by Category"
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="text-xs font-semibold bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-full px-3 py-1.5 text-slate-700 dark:text-slate-200 shadow-xs"
                      >
                        <option value="all">All Categories</option>
                        {ISSUE_CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.shortLabel}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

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

        {/* Public Verified Fixes Tab */}
        {activeTab === 'verified_fixes' ? (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-24 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Accountability Loop
                </span>
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  Public Verified Fixes Feed
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Side-by-side Before vs. After resolution proof verified by NagarLens AI
                </p>
              </div>
              {!lockedCity && (
                <div className="flex flex-wrap gap-1.5">
                  {CITIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onCityChange(c.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        selectedCity === c.id
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {c.id === 'all' ? 'All' : c.city}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {cityIssues.filter((t) => t.status === 'resolved' && (t.resolutionImageUrl || t.afterPhotoUrl)).length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="font-display font-bold text-slate-800 dark:text-white">
                  No verified fixes yet in this municipality
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  When a Municipal Ward Officer resolves a reported hazard with a Resolution Proof Photo, it appears here with side-by-side verification.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cityIssues
                  .filter((t) => t.status === 'resolved' && (t.resolutionImageUrl || t.afterPhotoUrl))
                  .slice(0, 12)
                  .map((ticket) => (
                    <div
                      key={`public-verified-${ticket.id}`}
                      className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                          {ticket.id} · {ticket.ward}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          {ticket.aiVerifiedResolution ? 'AI Verified Clear' : 'Officer Resolved'}
                        </span>
                      </div>

                      <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {ticket.englishSummary || ticket.description}
                      </p>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold uppercase text-slate-400">
                            Before (Reported)
                          </span>
                          {ticket.beforePhotoUrl || ticket.photoUrl ? (
                            <img
                              src={ticket.beforePhotoUrl || ticket.photoUrl}
                              alt="Before fix"
                              className="w-full h-32 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className="w-full h-32 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[11px] text-slate-400">
                              No before photo
                            </div>
                          )}
                        </div>

                        <div className="space-y-1">
                          <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                            After (AI Verified)
                          </span>
                          <img
                            src={ticket.resolutionImageUrl || ticket.afterPhotoUrl}
                            alt="After fix"
                            className="w-full h-32 object-cover rounded-xl border border-emerald-300 dark:border-emerald-700"
                          />
                        </div>
                      </div>

                      {ticket.resolutionNote && (
                        <p className="text-xs text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 rounded-xl p-2.5">
                          <strong>Resolution Proof Note:</strong> {ticket.resolutionNote}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        ) : activeTab === 'my_reports' ? (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-24 space-y-4">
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
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                            Officer Proof (After)
                          </span>
                          {ticket.aiVerifiedResolution && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              AI Verified Clear
                            </span>
                          )}
                        </div>
                        {ticket.resolutionImageUrl || ticket.afterPhotoUrl ? (
                          <img
                            src={ticket.resolutionImageUrl || ticket.afterPhotoUrl}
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
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Interactive OpenStreetMap */
          <div className="relative w-full h-[74vh] min-h-[480px] -mt-20 sm:-mt-24">
            <MapContainer
              center={mapViewport.center}
              zoom={mapViewport.zoom}
              className="w-full h-full"
              zoomControl={false}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapViewportController center={mapViewport.center} zoom={mapViewport.zoom} />
              <RouteBoundsController path={activeRoute?.path} />

              {userLocation && (
                <Marker
                  position={[userLocation.lat, userLocation.lng]}
                  icon={createUserLocationMarkerIcon()}
                >
                  <Popup>
                    <div className="p-2.5 bg-white dark:bg-slate-900 space-y-1">
                      <p className="text-xs font-extrabold text-blue-600 dark:text-blue-400">
                        You are here
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {userLocation.lat.toFixed(5)}, {userLocation.lng.toFixed(5)}
                      </p>
                    </div>
                  </Popup>
                </Marker>
              )}

              {activeRoute?.path && (
                <Polyline
                  positions={activeRoute.path}
                  pathOptions={{
                    color: '#2563eb',
                    weight: 5,
                    opacity: 0.85,
                  }}
                />
              )}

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

              {activeTab === 'amenities' &&
                filteredAmenities.map((item) => (
                  <Marker
                    key={item.id}
                    position={[item.lat, item.lng]}
                    icon={createAmenityMarkerIcon(item.type, item.source)}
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
                          {item.source === 'google_places' && (
                            <span className="inline-block mt-1 text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded">
                              Google Maps Places
                            </span>
                          )}
                        </div>

                        <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                          {item.rateLabel}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {item.hours}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleViewRoute(item)}
                          disabled={routingToId === item.id}
                          className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                        >
                          {routingToId === item.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Navigation className="w-3 h-3" />
                          )}
                          View Route / Get Directions
                        </button>

                        {item.type === 'parking' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleReportOvercharge({
                                municipalityId: getMunicipalityById(item.city).id,
                                description: `Parking overcharge reported at ${item.name} (${item.ward}).`,
                              })
                            }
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

            {/* Active Route Floating Card & GPS Status */}
            {(activeRoute || gpsStatusMsg) && (
              <div className="absolute bottom-20 left-3 right-3 sm:left-auto sm:right-4 sm:w-80 z-[400] space-y-2 pointer-events-auto">
                {activeRoute && (
                  <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-blue-200 dark:border-blue-800 shadow-xl p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                            Active Route Navigation
                          </p>
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            {activeRoute.source === 'gps_direct' ? 'Direct' : 'Via Roads'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {activeRoute.destName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveRoute(null)}
                        aria-label="Clear route"
                        className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span>Distance: {activeRoute.distanceText}</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        ETA: {activeRoute.durationText}
                      </span>
                    </div>
                    {Array.isArray(activeRoute.steps) && activeRoute.steps.length > 0 && (
                      <div className="max-h-28 overflow-y-auto space-y-1 border-t border-slate-100 dark:border-slate-800 pt-2 pr-1">
                        {activeRoute.steps.slice(0, 8).map((s, idx) => (
                          <div
                            key={`${idx}-${s.instruction}`}
                            className="flex items-start justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300"
                          >
                            <span className="leading-snug">
                              {idx + 1}. {s.instruction}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400 shrink-0">
                              {s.distanceText}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <a
                      href={activeRoute.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open Turn-by-Turn in Google Maps
                    </a>
                  </div>
                )}

                {gpsStatusMsg && !activeRoute && (
                  <div className="bg-slate-900/90 text-white text-[11px] font-medium px-3 py-2 rounded-xl shadow-lg flex items-center justify-between gap-2">
                    <span>{gpsStatusMsg}</span>
                    <button
                      type="button"
                      onClick={() => setGpsStatusMsg('')}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Bottom Report Drawer */}
        <CitizenReportDrawer
          isOpen={drawerOpen}
          onToggle={() => setDrawerOpen((prev) => !prev)}
          onClose={() => setDrawerOpen(false)}
          defaultCity={selectedCity}
          lockedCity={lockedCity}
          mapCenter={cityConfig.center}
          prefillData={prefillData}
          onRequireAuth={requireAuth}
          onIssueCreated={() => setActiveTab('my_reports')}
        />
      </section>
    </div>
  );
}
