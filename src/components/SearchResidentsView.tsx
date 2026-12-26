import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Edit3,
  FileText,
  Loader2,
  Printer,
  Search,
  X,
  ZoomIn,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Resident, VillageExecutive, VillageProfile } from '../types/register';
import { PaperRegisterPrint } from './PaperRegisterPrint';
import { ResidentFormView } from './ResidentFormView';
import { ResidentLcUpdatesSection } from './ResidentLcUpdatesSection';
import { TelegramImage } from './TelegramImage';
import { UpdateIdModal } from './UpdateIdModal';

interface SearchResidentsViewProps {
  villageProfile: VillageProfile;
  villageExecutives: VillageExecutive[];
  onBack: () => void;
  onDataChanged: () => void;
  isReadOnly?: boolean;
  onSubscriptionExpired?: () => void;
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | number | null | undefined;
  mono?: boolean;
}) {
  const display =
    value !== null && value !== undefined && String(value).trim() !== ''
      ? String(value)
      : '—';

  return (
    <div className="py-2.5 border-b border-[#EFECE4] last:border-b-0 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
      <span className="text-xs font-semibold text-[#55605B]">{label}</span>
      <span className={`text-sm font-semibold text-[#18201D] ${mono ? 'font-mono' : ''}`}>
        {display}
      </span>
    </div>
  );
}

export function SearchResidentsView({
  villageProfile,
  villageExecutives,
  onBack,
  onDataChanged,
  isReadOnly = false,
  onSubscriptionExpired,
}: SearchResidentsViewProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showPaperPreview, setShowPaperPreview] = useState(false);
  const [justSavedEdit, setJustSavedEdit] = useState(false);
  const [includeIdPhotosInPrint, setIncludeIdPhotosInPrint] = useState(false);
  const [showUpdateIdModal, setShowUpdateIdModal] = useState(false);
  const [enlargedImage, setEnlargedImage] = useState<{ fileId: string; title: string } | null>(
    null
  );

  useEffect(() => {
    if (!enlargedImage) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setEnlargedImage(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enlargedImage]);

  async function runSearch(searchTerm: string) {
    setLoading(true);
    setErrorMessage(null);
    try {
      const cleaned = searchTerm.trim();
      let request = supabase
        .from('residents')
        .select('*')
        .order('name', { ascending: true })
        .limit(50);

      if (cleaned.length > 0) {
        const escaped = cleaned.replace(/[,()]/g, ' ').trim();
        request = request.or(
          `name.ilike.%${escaped}%,nin.ilike.%${escaped}%,id_number.ilike.%${escaped}%,vlg_card_no.ilike.%${escaped}%,village.ilike.%${escaped}%`
        );
      }

      const { data, error } = await request;
      if (error) {
        throw new Error(error.message);
      }

      setResults((data as Resident[]) || []);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to search residents. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runSearch('');
  }, []);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    runSearch(query);
  }

  function handleClearSearch() {
    setQuery('');
    runSearch('');
  }

  function handlePrint() {
    window.print();
  }

  if (selectedResident && isEditing && !isReadOnly) {
    return (
      <ResidentFormView
        villageProfile={villageProfile}
        initialResident={selectedResident}
        isReadOnly={isReadOnly}
        onSubscriptionExpired={onSubscriptionExpired}
        onSaved={(updated) => {
          if (updated) {
            setSelectedResident(updated);
            setResults((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
          }
          setJustSavedEdit(true);
          setIsEditing(false);
          onDataChanged();
        }}
        onBack={() => setIsEditing(false)}
      />
    );
  }

  if (selectedResident) {
    return (
      <>
        {/* Screen Detail View */}
        <main className="no-print max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={() => {
                  setSelectedResident(null);
                  setShowPaperPreview(false);
                  setJustSavedEdit(false);
                  setIncludeIdPhotosInPrint(false);
                  setShowUpdateIdModal(false);
                  setEnlargedImage(null);
                }}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#14532D] hover:underline mb-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Search Results</span>
              </button>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#18201D]">
                {selectedResident.name}
              </h1>
              <p className="text-sm text-[#55605B] mt-1 font-mono">
                {[
                  selectedResident.vlg_card_no ? `Card: ${selectedResident.vlg_card_no}` : null,
                  selectedResident.id_number
                    ? `${selectedResident.id_type || 'ID'}: ${selectedResident.id_number}`
                    : selectedResident.id_type || null,
                  selectedResident.nin ? `NIN: ${selectedResident.nin}` : null,
                  selectedResident.village || null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Resident Record'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setJustSavedEdit(false);
                    setIsEditing(true);
                  }}
                  className="flex-1 sm:flex-initial min-h-[48px] px-5 py-3 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Edit</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowPaperPreview((prev) => !prev)}
                className="flex-1 sm:flex-initial min-h-[48px] px-5 py-3 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{showPaperPreview ? 'Standard View' : 'Paper Preview'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="flex-1 sm:flex-initial min-h-[48px] px-6 py-3 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end">
            <label className="inline-flex items-center gap-3 min-h-[44px] px-4 py-2 rounded-xl border border-[#E2DFD7] bg-white hover:bg-[#F8F7F4] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeIdPhotosInPrint}
                onChange={(e) => setIncludeIdPhotosInPrint(e.target.checked)}
                className="w-5 h-5 rounded accent-[#14532D] cursor-pointer"
              />
              <span className="text-sm font-semibold text-[#18201D]">
                Include ID photos in print
              </span>
            </label>
          </div>

          {justSavedEdit && (
            <div
              role="status"
              className="flex items-center gap-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3.5 text-[#065F46] font-semibold text-base"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Saved</span>
            </div>
          )}

          {showPaperPreview ? (
            <div className="overflow-x-auto pb-4">
              <div className="min-w-[740px]">
                <PaperRegisterPrint
                  resident={selectedResident}
                  villageProfile={villageProfile}
                  villageExecutives={villageExecutives}
                  includeIdPhotos={includeIdPhotosInPrint}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Photo & ID */}
              <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFECE4]">
                  <div>
                    <h2 className="text-base font-bold text-[#18201D]">
                      Photo &amp; ID
                    </h2>
                    <p className="text-xs sm:text-sm text-[#55605B] mt-0.5">
                      {selectedResident.id_type || selectedResident.id_number
                        ? [
                            selectedResident.id_type || 'ID Card',
                            selectedResident.id_number ? `No. ${selectedResident.id_number}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : selectedResident.nid_front_file_id || selectedResident.nid_back_file_id
                        ? 'ID Card on file'
                        : 'No ID card on file'}
                    </p>
                  </div>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setJustSavedEdit(false);
                        setShowUpdateIdModal(true);
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#14532D] font-semibold text-sm flex items-center gap-2 cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>Update ID</span>
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <p className="text-xs font-semibold text-[#55605B] mb-2">Resident Photo</p>
                    <TelegramImage
                      fileId={selectedResident.photo_file_id}
                      alt={`${selectedResident.name} photo`}
                      emptyLabel="No photo saved"
                      className="w-full h-56 rounded-xl"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <p className="text-xs font-semibold text-[#55605B]">
                        {selectedResident.id_type
                          ? `${selectedResident.id_type} (Front)`
                          : 'ID Card (Front)'}
                      </p>
                      {selectedResident.nid_front_file_id && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#14532D]">
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>Tap to enlarge</span>
                        </span>
                      )}
                    </div>
                    {selectedResident.nid_front_file_id ? (
                      <button
                        type="button"
                        onClick={() =>
                          setEnlargedImage({
                            fileId: selectedResident.nid_front_file_id!,
                            title: `${selectedResident.name} — ${
                              selectedResident.id_type || 'ID Card'
                            } (Front)`,
                          })
                        }
                        aria-label="Enlarge ID Card Front image"
                        className="w-full rounded-xl focus:outline-none focus:ring-2 focus:ring-[#14532D] cursor-zoom-in block"
                      >
                        <TelegramImage
                          fileId={selectedResident.nid_front_file_id}
                          alt={`${selectedResident.name} ID card front`}
                          emptyLabel="No front ID saved"
                          fit="contain"
                          className="w-full h-56 rounded-xl"
                        />
                      </button>
                    ) : (
                      <TelegramImage
                        fileId={null}
                        alt={`${selectedResident.name} ID card front`}
                        emptyLabel="No front ID saved"
                        fit="contain"
                        className="w-full h-56 rounded-xl"
                      />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <p className="text-xs font-semibold text-[#55605B]">
                        {selectedResident.id_type
                          ? `${selectedResident.id_type} (Back)`
                          : 'ID Card (Back)'}
                      </p>
                      {selectedResident.nid_back_file_id && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#14532D]">
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>Tap to enlarge</span>
                        </span>
                      )}
                    </div>
                    {selectedResident.nid_back_file_id ? (
                      <button
                        type="button"
                        onClick={() =>
                          setEnlargedImage({
                            fileId: selectedResident.nid_back_file_id!,
                            title: `${selectedResident.name} — ${
                              selectedResident.id_type || 'ID Card'
                            } (Back)`,
                          })
                        }
                        aria-label="Enlarge ID Card Back image"
                        className="w-full rounded-xl focus:outline-none focus:ring-2 focus:ring-[#14532D] cursor-zoom-in block"
                      >
                        <TelegramImage
                          fileId={selectedResident.nid_back_file_id}
                          alt={`${selectedResident.name} ID card back`}
                          emptyLabel="No back ID saved"
                          fit="contain"
                          className="w-full h-56 rounded-xl"
                        />
                      </button>
                    ) : (
                      <TelegramImage
                        fileId={null}
                        alt={`${selectedResident.name} ID card back`}
                        emptyLabel="No back ID saved"
                        fit="contain"
                        className="w-full h-56 rounded-xl"
                      />
                    )}
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
                  <h2 className="text-base font-bold text-[#18201D] pb-2 mb-2 border-b border-[#EFECE4]">
                    Personal &amp; Registration
                  </h2>
                  <DetailRow label="Registration Date" value={selectedResident.registration_date} mono />
                  <DetailRow label="VLG Card No." value={selectedResident.vlg_card_no} mono />
                  <DetailRow label="Full Name" value={selectedResident.name} />
                  <DetailRow label="Sex" value={selectedResident.sex} />
                  <DetailRow label="Age" value={selectedResident.age} mono />
                  <DetailRow label="Date of Birth" value={selectedResident.date_of_birth} mono />
                  <DetailRow label="ID Type" value={selectedResident.id_type} />
                  <DetailRow label="ID Number" value={selectedResident.id_number} mono />
                  <DetailRow label="NIN" value={selectedResident.nin} mono />
                  <DetailRow label="Tel" value={selectedResident.tel} mono />
                  <DetailRow label="Nationality" value={selectedResident.nationality} />
                  <DetailRow label="Religion" value={selectedResident.religion} />
                </section>

                <div className="space-y-6">
                  <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
                    <h2 className="text-base font-bold text-[#18201D] pb-2 mb-2 border-b border-[#EFECE4]">
                      Spouse &amp; Dependants
                    </h2>
                    <DetailRow label="Spouse Name" value={selectedResident.spouse_name} />
                    <DetailRow label="Spouse Tel" value={selectedResident.spouse_tel} mono />
                    <DetailRow label="No. of Dependants" value={selectedResident.no_of_dependants} mono />
                  </section>

                  <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
                    <h2 className="text-base font-bold text-[#18201D] pb-2 mb-2 border-b border-[#EFECE4]">
                      Origin
                    </h2>
                    <DetailRow label="District of Origin" value={selectedResident.district_of_origin} />
                    <DetailRow label="Sub-County" value={selectedResident.sub_county} />
                    <DetailRow label="Parish" value={selectedResident.parish} />
                    <DetailRow label="Village" value={selectedResident.village} />
                  </section>
                </div>

                <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
                  <h2 className="text-base font-bold text-[#18201D] pb-2 mb-2 border-b border-[#EFECE4]">
                    Work
                  </h2>
                  <DetailRow label="Occupation" value={selectedResident.occupation} />
                  <DetailRow label="Employer" value={selectedResident.employer} />
                  <DetailRow label="Place of Work" value={selectedResident.place_of_work} />
                  <DetailRow label="Work Tel" value={selectedResident.work_tel} mono />
                </section>

                <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
                  <h2 className="text-base font-bold text-[#18201D] pb-2 mb-2 border-b border-[#EFECE4]">
                    Next of Kin
                  </h2>
                  <DetailRow label="Next of Kin" value={selectedResident.next_of_kin} />
                  <DetailRow label="Relationship" value={selectedResident.kin_relationship} />
                  <DetailRow label="Resident Of" value={selectedResident.kin_resident_of} />
                  <DetailRow label="Tel" value={selectedResident.kin_tel} mono />
                </section>

                <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
                  <h2 className="text-base font-bold text-[#18201D] pb-2 mb-2 border-b border-[#EFECE4]">
                    Residential Status
                  </h2>
                  <DetailRow label="Status" value={selectedResident.residential_status} />
                  <DetailRow label="Resident At" value={selectedResident.resident_at} />
                  <DetailRow label="Landlord Name" value={selectedResident.landlord_name} />
                  <DetailRow label="House No." value={selectedResident.house_no} mono />
                  <DetailRow label="Plot No." value={selectedResident.plot_no} mono />
                  <DetailRow label="Landlord Tel" value={selectedResident.landlord_tel} mono />
                </section>

                <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
                  <h2 className="text-base font-bold text-[#18201D] pb-2 mb-2 border-b border-[#EFECE4]">
                    Parent / Guardian
                  </h2>
                  <DetailRow label="Guardian Name" value={selectedResident.guardian_name} />
                  <DetailRow label="Guardian Tel" value={selectedResident.guardian_tel} mono />
                  <DetailRow label="Guardian Village" value={selectedResident.guardian_village} />
                  <DetailRow label="Guardian Parish" value={selectedResident.guardian_parish} />
                  <DetailRow label="Guardian Sub-County" value={selectedResident.guardian_sub_county} />
                  <DetailRow label="Guardian District" value={selectedResident.guardian_district} />
                </section>
              </div>

              {selectedResident.id !== undefined && (
                <ResidentLcUpdatesSection
                  residentId={selectedResident.id}
                  isReadOnly={isReadOnly}
                  onSubscriptionExpired={onSubscriptionExpired}
                />
              )}
            </div>
          )}
        </main>

        {/* Enlarged ID Image Modal */}
        {enlargedImage && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={enlargedImage.title}
            onClick={() => setEnlargedImage(null)}
            className="no-print fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-4 text-white">
                <p className="text-sm sm:text-base font-semibold truncate">
                  {enlargedImage.title}
                </p>
                <button
                  type="button"
                  onClick={() => setEnlargedImage(null)}
                  aria-label="Close enlarged image"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="w-full rounded-xl overflow-hidden bg-black">
                <TelegramImage
                  fileId={enlargedImage.fileId}
                  alt={enlargedImage.title}
                  emptyLabel="Image unavailable"
                  fit="contain"
                  className="w-full h-[75vh] sm:h-[80vh] rounded-xl bg-black border-0"
                />
              </div>
            </div>
          </div>
        )}

        {/* Update ID Modal */}
        {showUpdateIdModal && !isReadOnly && (
          <UpdateIdModal
            resident={selectedResident}
            isReadOnly={isReadOnly}
            onSubscriptionExpired={onSubscriptionExpired}
            onSaved={(updated) => {
              setSelectedResident(updated);
              setResults((prev) =>
                prev.map((item) => (item.id === updated.id ? updated : item))
              );
              setShowUpdateIdModal(false);
              setJustSavedEdit(true);
            }}
            onClose={() => setShowUpdateIdModal(false)}
          />
        )}

        {/* Official Paper Register Sheet for Print */}
        <div className="hidden print:block">
          <PaperRegisterPrint
            resident={selectedResident}
            villageProfile={villageProfile}
            villageExecutives={villageExecutives}
            includeIdPhotos={includeIdPhotosInPrint}
          />
        </div>
      </>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="hidden md:inline-flex items-center gap-2 text-sm font-semibold text-[#14532D] hover:underline mb-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#18201D]">
          Search Residents
        </h1>
        <p className="text-sm text-[#55605B] mt-1">
          Search by name, NIN, VLG card no, or village. Tap a person to open their full record.
        </p>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-[#55605B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter name, NIN, VLG card no, or village..."
            aria-label="Search by name, NIN, VLG card no, or village"
            className="w-full min-h-[52px] pl-11 pr-11 py-3 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
          />
          {query && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#55605B] hover:text-[#18201D] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[52px] px-7 py-3 rounded-xl bg-[#14532D] hover:bg-[#166534] text-white font-bold text-base flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
          <span>Search</span>
        </button>
      </form>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-4 text-sm text-[#991B1B]"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <section className="bg-white border border-[#E2DFD7] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFECE4] flex items-center justify-between text-xs font-semibold text-[#55605B]">
          <span>{query.trim() ? 'Matching Residents' : 'All Residents (up to 50)'}</span>
          <span className="font-mono">{results.length} shown</span>
        </div>

        {loading ? (
          <div className="p-10 flex flex-col items-center justify-center text-[#55605B]">
            <Loader2 className="w-7 h-7 animate-spin text-[#14532D] mb-2" />
            <span className="text-sm font-medium">Searching register...</span>
          </div>
        ) : results.length === 0 ? (
          <div className="p-10 text-center text-[#55605B]">
            <p className="text-base font-semibold text-[#18201D]">No residents found</p>
            <p className="text-sm mt-1">
              Try a different name, NIN, VLG card number, or village.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFECE4]">
            {results.map((resident, idx) => (
              <button
                key={resident.id ?? `${resident.name}-${idx}`}
                type="button"
                onClick={() => {
                  setSelectedResident(resident);
                  setShowPaperPreview(false);
                  setJustSavedEdit(false);
                  setIncludeIdPhotosInPrint(false);
                  setShowUpdateIdModal(false);
                  setEnlargedImage(null);
                }}
                className="w-full min-h-[72px] px-5 py-4 text-left hover:bg-[#F8F7F4] active:bg-[#EFECE4] flex items-center justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-base font-bold text-[#18201D] truncate">
                    {resident.name}
                  </p>
                  <p className="text-xs sm:text-sm text-[#55605B] mt-1 font-mono truncate">
                    {[
                      resident.vlg_card_no ? `Card: ${resident.vlg_card_no}` : null,
                      resident.nin ? `NIN: ${resident.nin}` : null,
                      resident.village ? `Village: ${resident.village}` : null,
                      resident.tel ? `Tel: ${resident.tel}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'No card number or village listed'}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-[#55605B] shrink-0" />
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
