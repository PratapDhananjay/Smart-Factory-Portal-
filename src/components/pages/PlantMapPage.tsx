import React, { useMemo, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  Pin,
} from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  MapPin,
  Plus,
  Search,
  Trash2,
  Edit3,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCompactCurrency, formatNumber, groupByPlant } from '../../utils/analytics';
import { PlantLocation } from '../../types';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export function PlantMapPage() {
  const {
    plants,
    authorizedRecords,
    activeCompany,
    canEditCompany,
    upsertPlant,
    deletePlant,
    jumpToPlantDashboard,
    mapsQuotaExceeded,
    showToast,
  } = useApp();

  const currency = activeCompany?.currency || 'USD';
  const statsByPlant = useMemo(() => {
    const grouped = groupByPlant(authorizedRecords);
    const out: Record<string, (typeof grouped)[number]> = {};
    for (const row of grouped) out[row.plant] = row;
    return out;
  }, [authorizedRecords]);

  const [selectedPlantId, setSelectedPlantId] = useState<string | null>(plants[0]?.id ?? null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlant, setEditingPlant] = useState<PlantLocation | null>(null);
  const [geocoding, setGeocoding] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('USA');
  const [lat, setLat] = useState('39.8283');
  const [lng, setLng] = useState('-98.5795');
  const [managerName, setManagerName] = useState('');

  const selectedPlant = plants.find((p) => p.id === selectedPlantId) ?? null;

  const center = useMemo(() => {
    if (plants.length === 0) return { lat: 39.8283, lng: -98.5795 };
    const avgLat = plants.reduce((s, p) => s + p.lat, 0) / plants.length;
    const avgLng = plants.reduce((s, p) => s + p.lng, 0) / plants.length;
    return { lat: avgLat, lng: avgLng };
  }, [plants]);

  const openAdd = () => {
    setEditingPlant(null);
    setName('');
    setCode('');
    setAddress('');
    setCity('');
    setCountry('USA');
    setLat('39.8283');
    setLng('-98.5795');
    setManagerName('');
    setModalOpen(true);
  };

  const openEdit = (p: PlantLocation) => {
    setEditingPlant(p);
    setName(p.name);
    setCode(p.code || '');
    setAddress(p.address || '');
    setCity(p.city || '');
    setCountry(p.country || 'USA');
    setLat(String(p.lat));
    setLng(String(p.lng));
    setManagerName(p.managerName || '');
    setModalOpen(true);
  };

  const handleGeocode = async () => {
    if (!address.trim()) {
      showToast('error', 'Enter a street address first to look up coordinates.');
      return;
    }
    setGeocoding(true);
    try {
      const resp = await fetch('/api/geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: address.trim() }),
      });
      const data = (await resp.json()) as {
        lat?: number;
        lng?: number;
        formattedAddress?: string;
        error?: string;
      };
      if (resp.status === 429 || data.error?.includes('RESOURCE_EXHAUSTED')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        showToast('error', 'Geocoding quota reached. Please enter latitude and longitude manually.');
        return;
      }
      if (!resp.ok || data.lat === undefined || data.lng === undefined) {
        showToast('error', data.error || 'Could not resolve address. Enter coordinates manually.');
        return;
      }
      setLat(String(data.lat.toFixed(6)));
      setLng(String(data.lng.toFixed(6)));
      if (data.formattedAddress) setAddress(data.formattedAddress);
      showToast('success', 'Address coordinates resolved.');
    } catch {
      showToast('error', 'Geocoding request failed. Enter latitude and longitude manually.');
    } finally {
      setGeocoding(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numLat = Number(lat);
    const numLng = Number(lng);
    if (!name.trim() || !Number.isFinite(numLat) || !Number.isFinite(numLng)) {
      showToast('error', 'Enter a valid plant name and numeric coordinates.');
      return;
    }
    if (numLat < -90 || numLat > 90 || numLng < -180 || numLng > 180) {
      showToast('error', 'Latitude must be -90..90 and longitude must be -180..180.');
      return;
    }
    await upsertPlant(
      {
        name: name.trim(),
        code: code.trim(),
        address: address.trim(),
        city: city.trim(),
        country: country.trim(),
        lat: numLat,
        lng: numLng,
        managerName: managerName.trim(),
      },
      editingPlant?.id
    );
    setModalOpen(false);
  };

  const useInteractiveGoogleMap = Boolean(MAPS_API_KEY) && !mapsQuotaExceeded;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-[560px]">
      {/* Left plant list panel */}
      <div className="lg:col-span-4 bg-white border border-[#25b3e3] rounded-[4px] p-3 flex flex-col">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-bold text-[#0e2a3b]">Manufacturing Plants</h2>
            <p className="text-[11px] text-slate-500">{plants.length} registered facilities</p>
          </div>
          {canEditCompany && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#045b82] hover:bg-[#0678a3] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Plant
            </button>
          )}
        </div>

        <div className="space-y-2 overflow-y-auto flex-1 max-h-[500px] pr-1 slicer-scroll">
          {plants.map((p) => {
            const st = statsByPlant[p.name];
            const isSelected = p.id === selectedPlantId;
            return (
              <div
                key={p.id}
                onClick={() => setSelectedPlantId(p.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedPlantId(p.id);
                }}
                className={`p-3 rounded border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#0284c7] bg-[#edf8fc]'
                    : 'border-slate-200 hover:border-sky-300 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#0f293a] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{p.address || `${p.lat.toFixed(3)}, ${p.lng.toFixed(3)}`}</div>
                  </div>
                  {canEditCompany && (
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        aria-label={`Edit ${p.name}`}
                        className="p-1 text-slate-500 hover:text-[#045b82] hover:bg-sky-50 rounded cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePlant(p.id)}
                        aria-label={`Delete ${p.name}`}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 mt-2.5 pt-2 border-t border-slate-100 text-[11px] tabular-nums">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Produced</span>
                    <span className="font-bold text-slate-800">{formatNumber(st?.quantity ?? 0)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Revenue</span>
                    <span className="font-bold text-emerald-700">{formatCompactCurrency(st?.revenue ?? 0, currency)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Efficiency</span>
                    <span className="font-bold text-[#0273b5]">{(st?.efficiency ?? 0).toFixed(1)}%</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpToPlantDashboard(p.name);
                  }}
                  className="mt-2.5 w-full py-1.5 px-2 rounded bg-[#045b82] hover:bg-[#0678a3] text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  View Plant Dashboard
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            );
          })}
          {plants.length === 0 && (
            <div className="text-center py-10 text-xs text-slate-400">
              No plant locations configured yet.
            </div>
          )}
        </div>
      </div>

      {/* Right interactive map panel */}
      <div className="lg:col-span-8 bg-white border border-[#25b3e3] rounded-[4px] overflow-hidden flex flex-col min-h-[460px]">
        <div className="px-3 py-2 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm font-bold text-[#0e2a3b]">Interactive Plant Locations Map</span>
          <span className="text-[11px] text-slate-500">Click any marker to inspect factory KPIs</span>
        </div>

        <div className="flex-1 relative min-h-[420px] h-[500px]">
          {useInteractiveGoogleMap ? (
            <APIProvider apiKey={MAPS_API_KEY} language="en" region="US">
              <GoogleMap
                style={{ width: '100%', height: '100%' }}
                defaultCenter={center}
                defaultZoom={plants.length > 1 ? 4 : 10}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              >
                {plants.map((p) => (
                  <AdvancedMarker
                    key={p.id}
                    position={{ lat: p.lat, lng: p.lng }}
                    title={p.name}
                    onClick={() => setSelectedPlantId(p.id)}
                  >
                    <Pin
                      background={selectedPlantId === p.id ? '#ed7d31' : '#045b82'}
                      borderColor="#ffffff"
                      glyphColor="#ffffff"
                    />
                  </AdvancedMarker>
                ))}

                {selectedPlant && (
                  <InfoWindow
                    position={{ lat: selectedPlant.lat, lng: selectedPlant.lng }}
                    onCloseClick={() => setSelectedPlantId(null)}
                  >
                    <div className="min-w-[210px] p-1 text-slate-800">
                      <div className="font-bold text-sm text-[#045b82]">{selectedPlant.name}</div>
                      {selectedPlant.address && (
                        <div className="text-[11px] text-slate-500 mb-2">{selectedPlant.address}</div>
                      )}
                      {(() => {
                        const st = statsByPlant[selectedPlant.name];
                        return (
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs tabular-nums mb-2">
                            <div>Qty: <strong>{formatNumber(st?.quantity ?? 0)}</strong></div>
                            <div>Defects: <strong>{formatNumber(st?.defects ?? 0)}</strong></div>
                            <div>Revenue: <strong>{formatCompactCurrency(st?.revenue ?? 0, currency)}</strong></div>
                            <div>Efficiency: <strong>{(st?.efficiency ?? 0).toFixed(2)}%</strong></div>
                            <div className="col-span-2">Downtime: <strong>{(st?.downtime ?? 0).toFixed(2)} hrs</strong></div>
                          </div>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => jumpToPlantDashboard(selectedPlant.name)}
                        className="w-full py-1.5 px-2 rounded bg-[#045b82] text-white text-xs font-semibold cursor-pointer hover:bg-[#0678a3]"
                      >
                        View Plant Dashboard
                      </button>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="w-full h-full bg-[#e6f3f9] flex flex-col items-center justify-center p-6 relative">
              <div className="text-xs font-semibold text-[#045b82] mb-2">
                {mapsQuotaExceeded
                  ? 'Map display quota reached — showing coordinate directory view'
                  : 'Google Maps key not configured — showing coordinate plot'}
              </div>
              <svg viewBox="0 0 600 320" className="w-full max-w-[620px] bg-white rounded-lg border border-sky-200 shadow-sm">
                <rect width="600" height="320" fill="#eef7fb" />
                {[60, 120, 180, 240].map((y) => (
                  <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="#cfe6f2" strokeDasharray="4 4" />
                ))}
                {[100, 200, 300, 400, 500].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="320" stroke="#cfe6f2" strokeDasharray="4 4" />
                ))}
                {plants.map((p) => {
                  const x = Math.max(30, Math.min(570, ((p.lng + 130) / 70) * 540 + 30));
                  const y = Math.max(30, Math.min(290, ((52 - p.lat) / 28) * 260 + 30));
                  const active = p.id === selectedPlantId;
                  return (
                    <g
                      key={p.id}
                      transform={`translate(${x}, ${y})`}
                      className="cursor-pointer"
                      onClick={() => setSelectedPlantId(p.id)}
                    >
                      <circle r={active ? 14 : 10} fill={active ? '#ed7d31' : '#045b82'} stroke="#fff" strokeWidth="2.5" />
                      <text y={-16} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f293a">
                        {p.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
              {selectedPlant && (
                <div className="mt-4 bg-white border border-[#25b3e3] rounded-lg px-4 py-3 flex flex-wrap items-center gap-4 text-xs tabular-nums shadow-sm">
                  <strong className="text-[#045b82]">{selectedPlant.name}</strong>
                  <span>Qty: {formatNumber(statsByPlant[selectedPlant.name]?.quantity ?? 0)}</span>
                  <span>Defects: {formatNumber(statsByPlant[selectedPlant.name]?.defects ?? 0)}</span>
                  <span>Rev: {formatCompactCurrency(statsByPlant[selectedPlant.name]?.revenue ?? 0, currency)}</span>
                  <span>Eff: {(statsByPlant[selectedPlant.name]?.efficiency ?? 0).toFixed(2)}%</span>
                  <span>DT: {(statsByPlant[selectedPlant.name]?.downtime ?? 0).toFixed(1)} hrs</span>
                  <button
                    type="button"
                    onClick={() => jumpToPlantDashboard(selectedPlant.name)}
                    className="px-3 py-1 rounded bg-[#045b82] text-white font-semibold cursor-pointer"
                  >
                    View Plant Dashboard
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Plant Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-[#25b3e3] w-full max-w-lg shadow-xl overflow-hidden">
            <div className="dashboard-header-gradient text-white px-5 py-3 flex items-center justify-between">
              <h3 className="text-sm font-bold">{editingPlant ? 'Edit Plant Location' : 'Add Plant Location'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close modal" className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Plant Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Plant E"
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Plant Code</label>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="PLT-E"
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                <div className="flex gap-2">
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, City, State, ZIP"
                    className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
                  />
                  <button
                    type="button"
                    onClick={handleGeocode}
                    disabled={geocoding}
                    className="px-3 py-1.5 rounded bg-sky-100 hover:bg-sky-200 text-[#045b82] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Search className="w-3.5 h-3.5" />
                    {geocoding ? 'Finding...' : 'Lookup'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                  <input
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude</label>
                  <input
                    required
                    type="number"
                    step="any"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded tabular-nums focus:outline-none focus:border-[#045b82]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude</label>
                  <input
                    required
                    type="number"
                    step="any"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded tabular-nums focus:outline-none focus:border-[#045b82]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Plant Manager</label>
                <input
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-[#045b82] hover:bg-[#0678a3] text-white text-xs font-semibold cursor-pointer"
                >
                  {editingPlant ? 'Save Changes' : 'Add Plant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
