import React, { useEffect, useState } from 'react';
import { BedDouble, Edit3, Plus, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatINR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import type { PhysicalRoom, RoomCategory } from '../../shared/types';

export default function AdminRooms() {
  const { can } = useAuth();
  const { refreshSite } = useSite();
  const [categories, setCategories] = useState<RoomCategory[]>([]);
  const [physicalRooms, setPhysicalRooms] = useState<PhysicalRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [editingCat, setEditingCat] = useState<Partial<RoomCategory> | null>(null);
  const [newRoomNum, setNewRoomNum] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState('1');
  const [newRoomCatId, setNewRoomCatId] = useState<number>(0);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ categories: RoomCategory[]; physicalRooms: PhysicalRoom[] }>('/api/admin/rooms');
      setCategories(res.categories);
      setPhysicalRooms(res.physicalRooms);
      if (res.categories.length > 0 && newRoomCatId === 0) {
        setNewRoomCatId(res.categories[0].id);
      }
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddPhysicalRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomNum.trim() || !newRoomCatId) return;
    try {
      await apiFetch('/api/admin/physical-rooms', {
        method: 'POST',
        body: JSON.stringify({
          room_category_id: newRoomCatId,
          room_number: newRoomNum.trim(),
          floor: newRoomFloor.trim() || '1',
          status: 'active',
        }),
      });
      setNewRoomNum('');
      setFeedback({ type: 'ok', text: `Physical room ${newRoomNum.trim()} added and future inventory synced.` });
      await load();
      await refreshSite();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleToggleUnitStatus = async (unit: PhysicalRoom, nextStatus: 'active' | 'maintenance' | 'inactive') => {
    try {
      await apiFetch(`/api/admin/physical-rooms/${unit.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setFeedback({ type: 'ok', text: `Room ${unit.room_number} marked as ${nextStatus}.` });
      await load();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2421]">Rooms & Physical Units</h2>
          <p className="text-xs text-[#6B706B] mt-0.5">
            Manage room categories, occupancy limits, base nightly tariffs, and individual physical room inventory.
          </p>
        </div>
        {can('rooms:write') && (
          <button
            type="button"
            onClick={() =>
              setEditingCat({
                slug: '',
                name: '',
                short_description: '',
                description: '',
                category_type: 'Deluxe',
                max_adults: 2,
                max_children: 1,
                max_guests: 3,
                base_occupancy: 2,
                bed_configuration: '1 King Bed',
                size_sqm: 34,
                bathroom_info: 'Walk-in rain shower with heated towel rail',
                view_label: 'Courtyard View',
                base_rate_paise: 750000,
                extra_adult_paise: 150000,
                child_charge_paise: 75000,
                main_image_url: '/media/room-deluxe.jpg',
                gallery_urls: [],
                amenities: ['Central Heating', 'High-Speed Wi-Fi', 'Kashmiri Kahwa Kettle'],
                policies: 'Check-in 2:00 PM · Check-out 11:00 AM',
                status: 'active',
                is_demo: 0,
              })
            }
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-[#293B32] hover:bg-[#1F2E27] text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Room Category
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 text-xs border flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Room Categories Table */}
      <div className="bg-white border border-[#E4E6E3] overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#6B706B]">Loading room categories…</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#ECEEEB] bg-[#FAFBF9] text-[#6B706B]">
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Type & Size</th>
                <th className="py-3 px-4 font-medium">Capacity</th>
                <th className="py-3 px-4 font-medium text-right">Base Rate</th>
                <th className="py-3 px-4 font-medium text-right">Physical Units</th>
                <th className="py-3 px-4 font-medium">Status</th>
                {can('rooms:write') && <th className="py-3 px-4 font-medium text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F1] tabular-nums">
              {categories.map((cat) => {
                const units = physicalRooms.filter((p) => p.room_category_id === cat.id);
                const activeUnits = units.filter((u) => u.status === 'active').length;
                return (
                  <tr key={cat.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#1F2421]">{cat.name}</div>
                      <div className="text-[11px] text-[#6B706B] font-mono">/{cat.slug}</div>
                    </td>
                    <td className="py-3 px-4 text-[#3F4541]">
                      {cat.category_type} · {cat.size_sqm} m²
                      <div className="text-[11px] text-[#6B706B]">{cat.bed_configuration}</div>
                    </td>
                    <td className="py-3 px-4 text-[#3F4541]">
                      Max {cat.max_guests} ({cat.max_adults}A / {cat.max_children}C)
                      <div className="text-[11px] text-[#6B706B]">Base {cat.base_occupancy}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#1F2421]">
                      {formatINR(cat.base_rate_paise)}
                      <div className="text-[11px] text-[#6B706B] font-normal">
                        +{formatINR(cat.extra_adult_paise)} extra adult
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-[#3F4541]">
                      {activeUnits} active / {units.length} total
                    </td>
                    <td className="py-3 px-4 capitalize text-[#3F4541]">
                      {cat.status} {cat.is_demo ? '· Demo' : ''}
                    </td>
                    {can('rooms:write') && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setEditingCat(cat)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D4D8D2] hover:border-[#293B32] text-[#293B32] cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Physical Room Units Management */}
      <div className="bg-white border border-[#E4E6E3] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1F2421] flex items-center gap-2">
              <BedDouble className="w-4 h-4 text-[#293B32]" />
              Physical Room Units ({physicalRooms.length})
            </h3>
            <p className="text-xs text-[#6B706B]">
              Maintenance or inactive units automatically reduce future sellable inventory capacity.
            </p>
          </div>
          {can('rooms:write') && (
            <form onSubmit={handleAddPhysicalRoom} className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={newRoomCatId}
                onChange={(e) => setNewRoomCatId(Number(e.target.value))}
                className="h-8 px-2 bg-white border border-[#D4D8D2]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Room # (e.g. 205)"
                value={newRoomNum}
                onChange={(e) => setNewRoomNum(e.target.value)}
                className="h-8 w-32 px-2 border border-[#D4D8D2]"
              />
              <input
                type="text"
                placeholder="Floor"
                value={newRoomFloor}
                onChange={(e) => setNewRoomFloor(e.target.value)}
                className="h-8 w-16 px-2 border border-[#D4D8D2]"
              />
              <button
                type="submit"
                className="h-8 px-3 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] cursor-pointer"
              >
                Add Unit
              </button>
            </form>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {physicalRooms.map((unit) => {
            const cat = categories.find((c) => c.id === unit.room_category_id);
            return (
              <div
                key={unit.id}
                className="border border-[#ECEEEB] bg-[#FAFBF9] p-3 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#1F2421] tabular-nums">
                    Room {unit.room_number} · Floor {unit.floor}
                  </div>
                  <div className="text-[11px] text-[#6B706B] truncate">{cat?.name || `Category #${unit.room_category_id}`}</div>
                </div>
                {can('rooms:write') ? (
                  <select
                    value={unit.status}
                    onChange={(e) => handleToggleUnitStatus(unit, e.target.value as any)}
                    className={`h-7 px-2 text-[11px] border bg-white ${
                      unit.status === 'active'
                        ? 'border-[#A7F3D0] text-[#065F46]'
                        : unit.status === 'maintenance'
                        ? 'border-[#FDE68A] text-[#92400E]'
                        : 'border-[#D4D8D2] text-[#6B706B]'
                    }`}
                  >
                    <option value="active">Active</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="inactive">Inactive</option>
                  </select>
                ) : (
                  <span className="text-[11px] capitalize text-[#6B706B]">{unit.status}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Create / Edit Modal */}
      {editingCat && (
        <RoomCategoryModal
          initial={editingCat}
          onClose={() => setEditingCat(null)}
          onSaved={async (msg) => {
            setEditingCat(null);
            setFeedback({ type: 'ok', text: msg });
            await load();
            await refreshSite();
          }}
        />
      )}
    </div>
  );
}

function RoomCategoryModal({
  initial,
  onClose,
  onSaved,
}: {
  initial: Partial<RoomCategory>;
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
}) {
  const isEdit = Boolean(initial.id);
  const [name, setName] = useState(initial.name || '');
  const [slug, setSlug] = useState(initial.slug || '');
  const [categoryType, setCategoryType] = useState(initial.category_type || 'Deluxe');
  const [shortDesc, setShortDesc] = useState(initial.short_description || '');
  const [description, setDescription] = useState(initial.description || '');
  const [maxAdults, setMaxAdults] = useState(initial.max_adults ?? 2);
  const [maxChildren, setMaxChildren] = useState(initial.max_children ?? 1);
  const [maxGuests, setMaxGuests] = useState(initial.max_guests ?? 3);
  const [baseOcc, setBaseOcc] = useState(initial.base_occupancy ?? 2);
  const [bedConfig, setBedConfig] = useState(initial.bed_configuration || '1 King Bed');
  const [sizeSqm, setSizeSqm] = useState(initial.size_sqm ?? 34);
  const [viewLabel, setViewLabel] = useState(initial.view_label || '');
  const [bathroomInfo, setBathroomInfo] = useState(initial.bathroom_info || '');
  const [baseRateInr, setBaseRateInr] = useState(String(Math.round((initial.base_rate_paise ?? 750000) / 100)));
  const [extraAdultInr, setExtraAdultInr] = useState(String(Math.round((initial.extra_adult_paise ?? 150000) / 100)));
  const [childInr, setChildInr] = useState(String(Math.round((initial.child_charge_paise ?? 75000) / 100)));
  const [mainImageUrl, setMainImageUrl] = useState(initial.main_image_url || '/media/room-deluxe.jpg');
  const [amenitiesText, setAmenitiesText] = useState((initial.amenities || []).join(', '));
  const [policies, setPolicies] = useState(initial.policies || '');
  const [status, setStatus] = useState<'active' | 'draft' | 'archived'>(initial.status || 'active');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const payload = {
      slug: slug.trim().toLowerCase(),
      name: name.trim(),
      short_description: shortDesc.trim(),
      description: description.trim(),
      category_type: categoryType.trim(),
      max_adults: maxAdults,
      max_children: maxChildren,
      max_guests: maxGuests,
      base_occupancy: baseOcc,
      bed_configuration: bedConfig.trim(),
      size_sqm: sizeSqm,
      bathroom_info: bathroomInfo.trim(),
      view_label: viewLabel.trim(),
      base_rate_paise: Math.max(0, Math.round(Number(baseRateInr || 0) * 100)),
      extra_adult_paise: Math.max(0, Math.round(Number(extraAdultInr || 0) * 100)),
      child_charge_paise: Math.max(0, Math.round(Number(childInr || 0) * 100)),
      main_image_url: mainImageUrl.trim(),
      gallery_urls: initial.gallery_urls || [],
      amenities: amenitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      policies: policies.trim(),
      status,
      is_demo: 0,
    };
    try {
      if (isEdit) {
        await apiFetch(`/api/admin/rooms/${initial.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        await onSaved(`Updated room category "${payload.name}".`);
      } else {
        await apiFetch('/api/admin/rooms', { method: 'POST', body: JSON.stringify(payload) });
        await onSaved(`Created room category "${payload.name}".`);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl bg-white border border-[#E4E6E3] p-6 max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between border-b border-[#ECEEEB] pb-3 mb-4">
          <h3 className="text-base font-semibold text-[#1F2421]">
            {isEdit ? `Edit ${initial.name}` : 'Create Room Category'}
          </h3>
          <button type="button" onClick={onClose} className="p-1 text-[#6B706B] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {error && <div className="mb-4 p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">{error}</div>}
        <form onSubmit={submit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#6B706B] mb-1">Category Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!isEdit) {
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/(^-|-$)/g, '')
                    );
                  }
                }}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">URL Slug</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full h-9 px-2.5 font-mono border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Category Type</label>
              <input
                type="text"
                required
                value={categoryType}
                onChange={(e) => setCategoryType(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full h-9 px-2.5 bg-white border border-[#D4D8D2]"
              >
                <option value="active">Active (Bookable)</option>
                <option value="draft">Draft (Hidden)</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[#6B706B] mb-1">Short Description</label>
            <input
              type="text"
              required
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>
          <div>
            <label className="block text-[#6B706B] mb-1">Full Description</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 border border-[#D4D8D2]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[#6B706B] mb-1">Base Rate (INR)</label>
              <input
                type="number"
                min={0}
                value={baseRateInr}
                onChange={(e) => setBaseRateInr(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Extra Adult (INR)</label>
              <input
                type="number"
                min={0}
                value={extraAdultInr}
                onChange={(e) => setExtraAdultInr(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Child Charge (INR)</label>
              <input
                type="number"
                min={0}
                value={childInr}
                onChange={(e) => setChildInr(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Size (m²)</label>
              <input
                type="number"
                min={10}
                value={sizeSqm}
                onChange={(e) => setSizeSqm(Number(e.target.value))}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[#6B706B] mb-1">Base Occupancy</label>
              <input
                type="number"
                min={1}
                value={baseOcc}
                onChange={(e) => setBaseOcc(Number(e.target.value))}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Max Adults</label>
              <input
                type="number"
                min={1}
                value={maxAdults}
                onChange={(e) => setMaxAdults(Number(e.target.value))}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Max Children</label>
              <input
                type="number"
                min={0}
                value={maxChildren}
                onChange={(e) => setMaxChildren(Number(e.target.value))}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">Max Guests</label>
              <input
                type="number"
                min={1}
                value={maxGuests}
                onChange={(e) => setMaxGuests(Number(e.target.value))}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#6B706B] mb-1">Bed Configuration</label>
              <input
                type="text"
                value={bedConfig}
                onChange={(e) => setBedConfig(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
            <div>
              <label className="block text-[#6B706B] mb-1">View Label</label>
              <input
                type="text"
                value={viewLabel}
                onChange={(e) => setViewLabel(e.target.value)}
                className="w-full h-9 px-2.5 border border-[#D4D8D2]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#6B706B] mb-1">Main Image URL (from Media Library or /uploads/...)</label>
            <input
              type="text"
              required
              value={mainImageUrl}
              onChange={(e) => setMainImageUrl(e.target.value)}
              className="w-full h-9 px-2.5 font-mono border border-[#D4D8D2]"
            />
          </div>
          <div>
            <label className="block text-[#6B706B] mb-1">Bathroom Details</label>
            <input
              type="text"
              value={bathroomInfo}
              onChange={(e) => setBathroomInfo(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>
          <div>
            <label className="block text-[#6B706B] mb-1">Amenities (comma-separated)</label>
            <input
              type="text"
              value={amenitiesText}
              onChange={(e) => setAmenitiesText(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>
          <div>
            <label className="block text-[#6B706B] mb-1">Room Policies</label>
            <input
              type="text"
              value={policies}
              onChange={(e) => setPolicies(e.target.value)}
              className="w-full h-9 px-2.5 border border-[#D4D8D2]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#ECEEEB]">
            <button type="button" onClick={onClose} className="h-9 px-4 border border-[#D4D8D2] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-5 bg-[#293B32] text-white font-medium hover:bg-[#1F2E27] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Saving…' : 'Save Category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
