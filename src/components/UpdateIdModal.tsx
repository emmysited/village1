import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CreditCard,
  Loader2,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { formatIdExpiryDate, parseIdFrontText, readIdImageText } from '../lib/nidOcr';
import { supabase, uploadTelegramFile } from '../lib/supabase';
import { getSaveErrorMessage, SUBSCRIPTION_EXPIRED_SAVE_ERROR } from '../lib/subscription';
import {
  ID_TYPE_OPTIONS,
  isOcrSupportedIdType,
  type Resident,
} from '../types/register';
import { TelegramImage } from './TelegramImage';

interface UpdateIdModalProps {
  resident: Resident;
  isReadOnly?: boolean;
  onSubscriptionExpired?: () => void;
  onSaved: (updatedResident: Resident) => void;
  onClose: () => void;
}

export function UpdateIdModal({
  resident,
  isReadOnly = false,
  onSubscriptionExpired,
  onSaved,
  onClose,
}: UpdateIdModalProps) {
  const [noIdCard, setNoIdCard] = useState<boolean>(
    !resident.id_type &&
      !resident.id_number &&
      !resident.nid_front_file_id &&
      !resident.nid_back_file_id
  );
  const [idType, setIdType] = useState<string>(resident.id_type || 'National ID');
  const [idNumber, setIdNumber] = useState<string>(resident.id_number || '');
  const [frontFileId, setFrontFileId] = useState<string>(resident.nid_front_file_id || '');
  const [backFileId, setBackFileId] = useState<string>(resident.nid_back_file_id || '');

  const [frontPreviewUrl, setFrontPreviewUrl] = useState<string | null>(null);
  const [backPreviewUrl, setBackPreviewUrl] = useState<string | null>(null);
  const [uploadingFront, setUploadingFront] = useState(false);
  const [uploadingBack, setUploadingBack] = useState(false);

  const [readingFront, setReadingFront] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [idExpiredDate, setIdExpiredDate] = useState<string | null>(null);
  const [autoFilledIdNumber, setAutoFilledIdNumber] = useState(false);
  const [idDetailsChecked, setIdDetailsChecked] = useState(false);
  const userEditedIdNumberRef = useRef(false);
  const idTypeRef = useRef(idType);
  const idNumberRef = useRef(idNumber);
  const ocrRunIdRef = useRef(0);

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    idTypeRef.current = idType;
  }, [idType]);

  useEffect(() => {
    idNumberRef.current = idNumber;
  }, [idNumber]);

  useEffect(() => {
    return () => {
      if (frontPreviewUrl) URL.revokeObjectURL(frontPreviewUrl);
    };
  }, [frontPreviewUrl]);

  useEffect(() => {
    return () => {
      if (backPreviewUrl) URL.revokeObjectURL(backPreviewUrl);
    };
  }, [backPreviewUrl]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  async function runFrontOcr(file: File) {
    const runId = ++ocrRunIdRef.current;
    setReadingFront(true);
    setOcrProgress(0);
    setOcrNotice(null);

    try {
      const rawText = await readIdImageText(file, (percent) => {
        if (ocrRunIdRef.current === runId) {
          setOcrProgress(percent);
        }
      });

      if (ocrRunIdRef.current !== runId) return;

      const parsed = parseIdFrontText(rawText);

      if (parsed.is_expired && parsed.expiry_date) {
        setIdExpiredDate(parsed.expiry_date);
      } else if (parsed.expiry_date) {
        setIdExpiredDate(null);
      }

      if (parsed.card_number) {
        if (!userEditedIdNumberRef.current && (!idNumberRef.current.trim() || autoFilledIdNumber)) {
          setIdNumber(parsed.card_number);
          setAutoFilledIdNumber(true);
          setIdDetailsChecked(false);
        }
      } else if (parsed.foundCount === 0 && !parsed.expiry_date) {
        setOcrNotice('Could not read the ID. Please type the details.');
      }
    } catch {
      if (ocrRunIdRef.current === runId) {
        setOcrNotice('Could not read the ID. Please type the details.');
      }
    } finally {
      if (ocrRunIdRef.current === runId) {
        setReadingFront(false);
      }
    }
  }

  async function handleFileSelect(
    event: ChangeEvent<HTMLInputElement>,
    side: 'front' | 'back'
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    const preview = URL.createObjectURL(file);

    if (side === 'front') {
      if (frontPreviewUrl) URL.revokeObjectURL(frontPreviewUrl);
      setFrontPreviewUrl(preview);
      setUploadingFront(true);
      if (isOcrSupportedIdType(idTypeRef.current)) {
        void runFrontOcr(file);
      }
    } else {
      if (backPreviewUrl) URL.revokeObjectURL(backPreviewUrl);
      setBackPreviewUrl(preview);
      setUploadingBack(true);
    }

    try {
      const fileId = await uploadTelegramFile(file);
      if (side === 'front') {
        setFrontFileId(fileId);
      } else {
        setBackFileId(fileId);
      }
    } catch (err) {
      URL.revokeObjectURL(preview);
      if (side === 'front') {
        setFrontPreviewUrl(null);
      } else {
        setBackPreviewUrl(null);
      }
      setErrorMessage(
        `${side === 'front' ? 'Front' : 'Back'} ID upload failed: ${
          err instanceof Error ? err.message : 'Please try again.'
        }`
      );
    } finally {
      if (side === 'front') {
        setUploadingFront(false);
      } else {
        setUploadingBack(false);
      }
    }
  }

  function handleIdTypeChange(nextType: string) {
    setIdType(nextType);
    if (!isOcrSupportedIdType(nextType)) {
      ocrRunIdRef.current++;
      setReadingFront(false);
      setOcrProgress(0);
      setOcrNotice(null);
      setIdExpiredDate(null);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (isReadOnly) {
      setErrorMessage(SUBSCRIPTION_EXPIRED_SAVE_ERROR);
      return;
    }

    if (uploadingFront || uploadingBack) {
      setErrorMessage('Please wait for the ID photo uploads to finish.');
      return;
    }

    if (!noIdCard && !frontFileId) {
      setErrorMessage(
        'Please upload the ID Card (Front) photo, or tick "Resident has no ID card".'
      );
      return;
    }

    if (autoFilledIdNumber && !noIdCard && !idDetailsChecked) {
      setErrorMessage('Please check these details against the ID before saving.');
      return;
    }

    if (resident.id === undefined) {
      setErrorMessage('Resident record ID is missing.');
      return;
    }

    setSaving(true);
    try {
      const updatePayload = noIdCard
        ? {
            id_type: null,
            id_number: null,
            nid_front_file_id: null,
            nid_back_file_id: null,
          }
        : {
            id_type: idType.trim() || null,
            id_number: idNumber.trim() || null,
            nid_front_file_id: frontFileId || null,
            nid_back_file_id: backFileId || null,
          };

      const { data, error } = await supabase
        .from('residents')
        .update(updatePayload)
        .eq('id', resident.id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      onSaved(data as Resident);
    } catch (err) {
      const { message, isSubscriptionError } = getSaveErrorMessage(
        err,
        'Could not update ID details. Please try again.'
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
    'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]';
  const autoFilledClass =
    'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#EAB308] bg-[#FEF9C3] text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#CA8A04] focus:border-[#CA8A04] font-mono';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-id-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
      className="no-print fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-[#E2DFD7] rounded-2xl shadow-xl my-auto overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFECE4] flex items-center justify-between gap-4">
          <div>
            <h2 id="update-id-modal-title" className="text-lg sm:text-xl font-bold text-[#18201D]">
              Update ID Card
            </h2>
            <p className="text-xs sm:text-sm text-[#55605B] mt-0.5 truncate">
              {resident.name} · Current ID photos are kept until you tap Save.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close Update ID dialog"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#55605B] hover:text-[#18201D] hover:bg-[#F3F1EC] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 text-sm text-[#991B1B]"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Resident has no ID card */}
          <button
            type="button"
            role="checkbox"
            aria-checked={noIdCard}
            onClick={() => {
              setNoIdCard((prev) => {
                const next = !prev;
                if (next) {
                  ocrRunIdRef.current++;
                  setReadingFront(false);
                  setOcrProgress(0);
                  setOcrNotice(null);
                  setIdExpiredDate(null);
                }
                return next;
              });
              if (errorMessage) setErrorMessage(null);
            }}
            className={`w-full sm:w-auto min-h-[48px] px-4 py-2.5 rounded-xl border text-left font-semibold text-sm flex items-center gap-3 transition-colors cursor-pointer ${
              noIdCard
                ? 'bg-[#EEF5F0] border-[#14532D] text-[#14532D]'
                : 'bg-[#FAF9F6] border-[#D4D0C5] text-[#18201D] hover:bg-[#F1EFE9]'
            }`}
          >
            <span
              className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                noIdCard
                  ? 'bg-[#14532D] border-[#14532D] text-white'
                  : 'bg-white border-[#9CA3AF]'
              }`}
            >
              {noIdCard && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            </span>
            <span>Resident has no ID card</span>
          </button>

          {!noIdCard && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="update_id_type"
                    className="block text-sm font-semibold text-[#18201D] mb-1.5"
                  >
                    ID Type
                  </label>
                  <select
                    id="update_id_type"
                    value={idType}
                    onChange={(e) => handleIdTypeChange(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select ID type</option>
                    {ID_TYPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="update_id_number"
                    className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#18201D] mb-1.5"
                  >
                    <span>ID Number</span>
                    {autoFilledIdNumber && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#FEF08A] border border-[#EAB308]/60 text-[11px] font-bold text-[#854D0E] leading-none">
                        From ID
                      </span>
                    )}
                  </label>
                  <input
                    id="update_id_number"
                    type="text"
                    value={idNumber}
                    onChange={(e) => {
                      userEditedIdNumberRef.current = true;
                      setAutoFilledIdNumber(false);
                      setIdNumber(e.target.value);
                    }}
                    placeholder="Card / document number"
                    className={autoFilledIdNumber ? autoFilledClass : `${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Front */}
                <div className="flex flex-col gap-3">
                  <span className="text-sm font-semibold text-[#18201D]">ID Card (Front) *</span>
                  <TelegramImage
                    fileId={frontFileId}
                    localPreviewUrl={frontPreviewUrl}
                    alt="ID card front"
                    emptyLabel="No front ID uploaded"
                    fit="contain"
                    className="w-full h-44 rounded-xl"
                  />
                  <input
                    ref={frontInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileSelect(e, 'front')}
                    className="sr-only"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingFront}
                      onClick={() => frontInputRef.current?.click()}
                      className="flex-1 min-h-[46px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#18201D] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {uploadingFront ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" />
                          <span>{frontFileId ? 'Replace Front' : 'Upload Front'}</span>
                        </>
                      )}
                    </button>
                    {(frontFileId || frontPreviewUrl) && !uploadingFront && (
                      <button
                        type="button"
                        aria-label="Remove front ID"
                        onClick={() => {
                          if (frontPreviewUrl) URL.revokeObjectURL(frontPreviewUrl);
                          setFrontPreviewUrl(null);
                          setFrontFileId('');
                        }}
                        className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#55605B] leading-snug">
                    Lay the card flat, use good light, avoid glare, fill the frame.
                  </p>
                </div>

                {/* Back (Optional) */}
                <div className="flex flex-col gap-3">
                  <span className="text-sm font-semibold text-[#18201D]">
                    ID Card (Back) <span className="font-normal text-[#55605B]">(Optional)</span>
                  </span>
                  <TelegramImage
                    fileId={backFileId}
                    localPreviewUrl={backPreviewUrl}
                    alt="ID card back"
                    emptyLabel="No back ID uploaded"
                    fit="contain"
                    className="w-full h-44 rounded-xl"
                  />
                  <input
                    ref={backInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileSelect(e, 'back')}
                    className="sr-only"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingBack}
                      onClick={() => backInputRef.current?.click()}
                      className="flex-1 min-h-[46px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#18201D] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {uploadingBack ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" />
                          <span>{backFileId ? 'Replace Back' : 'Upload Back (Optional)'}</span>
                        </>
                      )}
                    </button>
                    {(backFileId || backPreviewUrl) && !uploadingBack && (
                      <button
                        type="button"
                        aria-label="Remove back ID"
                        onClick={() => {
                          if (backPreviewUrl) URL.revokeObjectURL(backPreviewUrl);
                          setBackPreviewUrl(null);
                          setBackFileId('');
                        }}
                        className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#55605B] leading-snug">
                    Lay the card flat, use good light, avoid glare, fill the frame.
                  </p>
                </div>
              </div>

              {readingFront && (
                <div
                  role="status"
                  className="rounded-xl bg-[#F4F6F3] border border-[#DCE3DB] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3 text-sm font-semibold text-[#14532D]">
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Reading ID…</span>
                    </span>
                    <span className="font-mono text-xs">{ocrProgress}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#DCE3DB] overflow-hidden">
                    <div
                      className="h-full bg-[#14532D] transition-all duration-200 rounded-full"
                      style={{ width: `${Math.max(4, ocrProgress)}%` }}
                    />
                  </div>
                </div>
              )}

              {idExpiredDate && (
                <p className="text-xs sm:text-sm text-[#55605B]">
                  ID expired on {formatIdExpiryDate(idExpiredDate)}. Update when the new one arrives.
                </p>
              )}

              {ocrNotice && !readingFront && (
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-xl bg-[#FEF3C7] border border-[#FCD34D] px-4 py-3 text-sm font-medium text-[#92400E]"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{ocrNotice}</span>
                </div>
              )}

              {autoFilledIdNumber && (
                <div className="rounded-xl bg-[#FEF9C3] border border-[#EAB308] p-4 space-y-3">
                  <div className="flex items-start gap-2.5 text-sm font-semibold text-[#854D0E]">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>Please check these details against the ID before saving.</span>
                  </div>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={idDetailsChecked}
                    onClick={() => {
                      setIdDetailsChecked((prev) => !prev);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className={`w-full min-h-[46px] px-4 py-2 rounded-xl border text-left font-semibold text-sm flex items-center gap-3 cursor-pointer ${
                      idDetailsChecked
                        ? 'bg-[#EEF5F0] border-[#14532D] text-[#14532D]'
                        : 'bg-white border-[#CA8A04] text-[#18201D] hover:bg-[#FEFCE8]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                        idDetailsChecked
                          ? 'bg-[#14532D] border-[#14532D] text-white'
                          : 'bg-white border-[#CA8A04]'
                      }`}
                    >
                      {idDetailsChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                    <span>I have checked the auto-filled details</span>
                  </button>
                </div>
              )}
            </>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="submit"
              disabled={
                isReadOnly ||
                saving ||
                uploadingFront ||
                uploadingBack ||
                (!noIdCard && autoFilledIdNumber && !idDetailsChecked)
              }
              className="flex-1 min-h-[50px] px-6 py-3 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  <span>Save ID</span>
                </>
              )}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[50px] px-6 py-3 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-base cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
