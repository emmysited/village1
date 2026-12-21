import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Loader2,
  LogOut,
  Save,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getSaveErrorMessage, SUBSCRIPTION_EXPIRED_SAVE_ERROR } from '../lib/subscription';
import {
  AREA_TYPE_OPTIONS,
  EXECUTIVE_POSITIONS,
  type AreaType,
  type VillageExecutive,
  type VillageProfile,
} from '../types/register';

interface VillageProfileViewProps {
  existingProfile: VillageProfile | null;
  existingExecutives: VillageExecutive[];
  isGateMode: boolean;
  onSaved: (profile: VillageProfile, executives: VillageExecutive[]) => void;
  onBack?: () => void;
  onLogout?: () => void;
  loggingOut?: boolean;
  isReadOnly?: boolean;
  onSubscriptionExpired?: () => void;
}

interface ExecutiveDraft {
  id?: string;
  position: string;
  name: string;
  tel: string;
}

function buildExecutiveDrafts(existing: VillageExecutive[]): ExecutiveDraft[] {
  return EXECUTIVE_POSITIONS.map((position) => {
    const match = existing.find((item) => item.position === position);
    return {
      id: match?.id,
      position,
      name: match?.name ?? '',
      tel: match?.tel ?? '',
    };
  });
}

export function VillageProfileView({
  existingProfile,
  existingExecutives,
  isGateMode,
  onSaved,
  onBack,
  onLogout,
  loggingOut = false,
  isReadOnly = false,
  onSubscriptionExpired,
}: VillageProfileViewProps) {
  const [region, setRegion] = useState(existingProfile?.region ?? '');
  const [district, setDistrict] = useState(existingProfile?.district ?? '');
  const [countyConstituency, setCountyConstituency] = useState(
    existingProfile?.county_constituency ?? ''
  );
  const [areaType, setAreaType] = useState<AreaType | ''>(
    existingProfile?.area_type ?? ''
  );
  const [areaName, setAreaName] = useState(existingProfile?.area_name ?? '');
  const [parish, setParish] = useState(existingProfile?.parish ?? '');
  const [village, setVillage] = useState(existingProfile?.village ?? '');

  const [executives, setExecutives] = useState<ExecutiveDraft[]>(() =>
    buildExecutiveDrafts(existingExecutives)
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setRegion(existingProfile?.region ?? '');
    setDistrict(existingProfile?.district ?? '');
    setCountyConstituency(existingProfile?.county_constituency ?? '');
    setAreaType(existingProfile?.area_type ?? '');
    setAreaName(existingProfile?.area_name ?? '');
    setParish(existingProfile?.parish ?? '');
    setVillage(existingProfile?.village ?? '');
    setExecutives(buildExecutiveDrafts(existingExecutives));
  }, [existingProfile, existingExecutives]);

  function updateExecutive(index: number, field: 'name' | 'tel', value: string) {
    setExecutives((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
    if (savedNotice) setSavedNotice(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSavedNotice(false);

    if (isReadOnly) {
      setErrorMessage(SUBSCRIPTION_EXPIRED_SAVE_ERROR);
      return;
    }

    if (
      !region.trim() ||
      !district.trim() ||
      !countyConstituency.trim() ||
      !areaType ||
      !areaName.trim() ||
      !parish.trim() ||
      !village.trim()
    ) {
      setErrorMessage('Please fill in all village profile fields before saving.');
      return;
    }

    for (const exec of executives) {
      if (!exec.name.trim() || !exec.tel.trim()) {
        setErrorMessage(
          `Please enter both Name and Contact (Tel) for ${exec.position}.`
        );
        return;
      }
    }

    setSaving(true);
    try {
      const profilePayload = {
        region: region.trim(),
        district: district.trim(),
        county_constituency: countyConstituency.trim(),
        area_type: areaType,
        area_name: areaName.trim(),
        parish: parish.trim(),
        village: village.trim(),
      };

      let savedProfile: VillageProfile;

      if (existingProfile?.id) {
        const { data, error } = await supabase
          .from('village_profile')
          .update(profilePayload)
          .eq('id', existingProfile.id)
          .select()
          .single();

        if (error) throw error;
        savedProfile = data as VillageProfile;
      } else {
        const { data, error } = await supabase
          .from('village_profile')
          .insert(profilePayload)
          .select()
          .single();

        if (error) throw error;
        savedProfile = data as VillageProfile;
      }

      if (!savedProfile.id) {
        throw new Error('Village profile saved but did not return an ID.');
      }

      const toUpdate = executives.filter((exec) => Boolean(exec.id));
      const toInsert = executives.filter((exec) => !exec.id);

      const savedExecList: VillageExecutive[] = [];

      if (toUpdate.length > 0) {
        const updateResults = await Promise.all(
          toUpdate.map((exec) =>
            supabase
              .from('village_executives')
              .update({
                profile_id: savedProfile.id,
                position: exec.position,
                name: exec.name.trim(),
                tel: exec.tel.trim(),
              })
              .eq('id', exec.id!)
              .select()
              .single()
          )
        );

        for (const res of updateResults) {
          if (res.error) throw res.error;
          savedExecList.push(res.data as VillageExecutive);
        }
      }

      if (toInsert.length > 0) {
        const insertPayload = toInsert.map((exec) => ({
          profile_id: savedProfile.id,
          position: exec.position,
          name: exec.name.trim(),
          tel: exec.tel.trim(),
        }));

        const { data: insertedRows, error: insertErr } = await supabase
          .from('village_executives')
          .insert(insertPayload)
          .select();

        if (insertErr) throw insertErr;
        if (insertedRows) {
          savedExecList.push(...(insertedRows as VillageExecutive[]));
        }
      }

      // Preserve canonical order of EXECUTIVE_POSITIONS
      const orderedExecs = EXECUTIVE_POSITIONS.map((pos) =>
        savedExecList.find((item) => item.position === pos)
      ).filter((item): item is VillageExecutive => Boolean(item));

      setExecutives(buildExecutiveDrafts(orderedExecs));
      setSavedNotice(true);
      onSaved(savedProfile, orderedExecs);
    } catch (err) {
      const { message, isSubscriptionError } = getSaveErrorMessage(
        err,
        'Could not save village profile. Please try again.'
      );
      if (isSubscriptionError) {
        onSubscriptionExpired?.();
      }
      setErrorMessage(message);
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    'w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]';
  const labelClass = 'block text-sm font-semibold text-[#18201D] mb-1.5';

  return (
    <div className={isGateMode ? 'min-h-screen bg-[#F8F7F4] pb-12' : ''}>
      {isGateMode && (
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-[#E2DFD7]">
          <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
            <span className="font-display font-bold text-base sm:text-lg text-[#18201D] truncate">
              National Village Residents&apos; Data Register
            </span>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                disabled={loggingOut}
                className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-4 h-4" />
                <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
              </button>
            )}
          </div>
        </header>
      )}

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="mb-6">
          {!isGateMode && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="hidden md:inline-flex items-center gap-2 text-sm font-semibold text-[#14532D] hover:underline mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Dashboard</span>
            </button>
          )}
          <h1 className="text-2xl sm:text-3xl font-bold text-[#18201D]">
            {isGateMode ? 'Complete your village profile' : 'My Village Profile'}
          </h1>
          <p className="text-sm sm:text-base text-[#55605B] mt-1">
            {isGateMode
              ? 'Please enter your village details and all 11 village executive members before opening the register.'
              : 'Update your village location and executive committee details. All fields are required.'}
          </p>
        </div>

        {savedNotice && (
          <div
            role="status"
            className="mb-6 flex items-center gap-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-4 text-[#065F46] font-semibold text-base"
          >
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>Saved</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-4 text-sm text-[#991B1B]"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Village Location Details */}
          <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2.5 pb-3 mb-5 border-b border-[#EFECE4]">
              <Building2 className="w-5 h-5 text-[#14532D]" />
              <h2 className="text-lg font-bold text-[#18201D]">Village Details</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="profile_region" className={labelClass}>
                  Region *
                </label>
                <input
                  id="profile_region"
                  type="text"
                  required
                  value={region}
                  onChange={(e) => {
                    setRegion(e.target.value);
                    if (savedNotice) setSavedNotice(false);
                  }}
                  placeholder="Enter region"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="profile_district" className={labelClass}>
                  District *
                </label>
                <input
                  id="profile_district"
                  type="text"
                  required
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    if (savedNotice) setSavedNotice(false);
                  }}
                  placeholder="Enter district"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="profile_county" className={labelClass}>
                  County / Constituency *
                </label>
                <input
                  id="profile_county"
                  type="text"
                  required
                  value={countyConstituency}
                  onChange={(e) => {
                    setCountyConstituency(e.target.value);
                    if (savedNotice) setSavedNotice(false);
                  }}
                  placeholder="Enter county or constituency"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile_area_type" className={labelClass}>
                    Area Type *
                  </label>
                  <select
                    id="profile_area_type"
                    required
                    value={areaType}
                    onChange={(e) => {
                      setAreaType(e.target.value as AreaType | '');
                      if (savedNotice) setSavedNotice(false);
                    }}
                    className={inputClass}
                  >
                    <option value="">Select area type</option>
                    {AREA_TYPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="profile_area_name" className={labelClass}>
                    Area Name *
                  </label>
                  <input
                    id="profile_area_name"
                    type="text"
                    required
                    value={areaName}
                    onChange={(e) => {
                      setAreaName(e.target.value);
                      if (savedNotice) setSavedNotice(false);
                    }}
                    placeholder={
                      areaType ? `Enter ${areaType} name` : 'Enter sub-county, town council, or division name'
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="profile_parish" className={labelClass}>
                  Parish *
                </label>
                <input
                  id="profile_parish"
                  type="text"
                  required
                  value={parish}
                  onChange={(e) => {
                    setParish(e.target.value);
                    if (savedNotice) setSavedNotice(false);
                  }}
                  placeholder="Enter parish"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="profile_village" className={labelClass}>
                  Village *
                </label>
                <input
                  id="profile_village"
                  type="text"
                  required
                  value={village}
                  onChange={(e) => {
                    setVillage(e.target.value);
                    if (savedNotice) setSavedNotice(false);
                  }}
                  placeholder="Enter village"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* Village Executives */}
          <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2.5 pb-3 mb-5 border-b border-[#EFECE4]">
              <Users className="w-5 h-5 text-[#14532D]" />
              <div>
                <h2 className="text-lg font-bold text-[#18201D]">Village Executives</h2>
                <p className="text-xs text-[#55605B]">
                  Enter the full name and phone number for all 11 positions.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {executives.map((exec, index) => (
                <div
                  key={exec.position}
                  className="p-4 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-4">
                    <span className="block text-xs font-semibold text-[#55605B] mb-1">
                      Position {index + 1}
                    </span>
                    <p className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white border border-[#E2DFD7] font-semibold text-sm text-[#18201D] flex items-center">
                      {exec.position}
                    </p>
                  </div>

                  <div className="md:col-span-5">
                    <label
                      htmlFor={`exec_name_${index}`}
                      className="block text-xs font-semibold text-[#55605B] mb-1"
                    >
                      Name *
                    </label>
                    <input
                      id={`exec_name_${index}`}
                      type="text"
                      required
                      value={exec.name}
                      onChange={(e) => updateExecutive(index, 'name', e.target.value)}
                      placeholder="Full name"
                      className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label
                      htmlFor={`exec_tel_${index}`}
                      className="block text-xs font-semibold text-[#55605B] mb-1"
                    >
                      Contact (Tel) *
                    </label>
                    <input
                      id={`exec_tel_${index}`}
                      type="tel"
                      inputMode="tel"
                      required
                      value={exec.tel}
                      onChange={(e) => updateExecutive(index, 'tel', e.target.value)}
                      placeholder="07..."
                      className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base font-mono placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {savedNotice && (
            <div
              role="status"
              className="flex items-center gap-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-4 text-[#065F46] font-semibold text-base"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Saved</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-4 text-sm text-[#991B1B]"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2 pb-6">
            {!isReadOnly && (
              <button
                type="submit"
                disabled={saving}
                className="flex-1 min-h-[56px] px-6 py-4 rounded-xl bg-[#14532D] hover:bg-[#166534] active:scale-[0.99] disabled:opacity-60 text-white font-bold text-lg flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-sm"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    <span>{isGateMode ? 'Save Village Profile' : 'Save Changes'}</span>
                  </>
                )}
              </button>
            )}

            {!isGateMode && onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-h-[56px] px-6 py-4 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-base cursor-pointer"
              >
                Back
              </button>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
