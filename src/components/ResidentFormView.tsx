import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  calculateAgeFromDob,
  formatIdExpiryDate,
  parseIdBackText,
  parseIdFrontText,
  readIdImageText,
} from '../lib/nidOcr';
import { supabase, uploadTelegramFile } from '../lib/supabase';
import { getSaveErrorMessage, SUBSCRIPTION_EXPIRED_SAVE_ERROR } from '../lib/subscription';
import {
  createEmptyResidentForm,
  formValuesToPayload,
  ID_TYPE_OPTIONS,
  isOcrSupportedIdType,
  residentToFormValues,
  type Resident,
  type ResidentFormValues,
  type ResidentialStatus,
  type VillageProfile,
} from '../types/register';
import { TelegramImage } from './TelegramImage';

interface ResidentFormViewProps {
  villageProfile: VillageProfile;
  initialResident?: Resident | null;
  onSaved: (savedResident?: Resident) => void;
  onBack: () => void;
  isReadOnly?: boolean;
  onSubscriptionExpired?: () => void;
}

const RESIDENTIAL_OPTIONS: Exclude<ResidentialStatus, ''>[] = [
  'Ownership',
  'Tenant',
  'Working Resident',
];

function buildInitialValues(
  initialResident: Resident | null | undefined,
  villageProfile: VillageProfile
): ResidentFormValues {
  if (initialResident) {
    const base = residentToFormValues(initialResident);
    return {
      ...base,
      district_of_origin: base.district_of_origin || villageProfile.district,
      sub_county: base.sub_county || villageProfile.area_name,
      parish: base.parish || villageProfile.parish,
      village: base.village || villageProfile.village,
    };
  }
  return {
    ...createEmptyResidentForm(),
    district_of_origin: villageProfile.district,
    sub_county: villageProfile.area_name,
    parish: villageProfile.parish,
    village: villageProfile.village,
  };
}

export function ResidentFormView({
  villageProfile,
  initialResident,
  onSaved,
  onBack,
  isReadOnly = false,
  onSubscriptionExpired,
}: ResidentFormViewProps) {
  const isEditing = Boolean(initialResident?.id);

  const [values, setValues] = useState<ResidentFormValues>(() =>
    buildInitialValues(initialResident, villageProfile)
  );

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [nidFrontPreviewUrl, setNidFrontPreviewUrl] = useState<string | null>(null);
  const [nidBackPreviewUrl, setNidBackPreviewUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingNidFront, setUploadingNidFront] = useState(false);
  const [uploadingNidBack, setUploadingNidBack] = useState(false);
  const [residentConsented, setResidentConsented] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [noIdCard, setNoIdCard] = useState<boolean>(() => {
    if (!initialResident) return false;
    return (
      !initialResident.id_type &&
      !initialResident.id_number &&
      !initialResident.nid_front_file_id &&
      !initialResident.nid_back_file_id
    );
  });

  // Client-side OCR state (never uploaded for reading)
  const [readingSide, setReadingSide] = useState<'front' | 'back' | null>(null);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [idExpiredDate, setIdExpiredDate] = useState<string | null>(null);
  const [autoFilledFields, setAutoFilledFields] = useState<Set<keyof ResidentFormValues>>(
    () => new Set()
  );
  const [idDetailsChecked, setIdDetailsChecked] = useState(false);
  const userEditedFieldsRef = useRef<Set<keyof ResidentFormValues>>(new Set());
  const valuesRef = useRef<ResidentFormValues>(values);
  const autoFilledFieldsRef = useRef<Set<keyof ResidentFormValues>>(autoFilledFields);
  const ocrRunIdRef = useRef(0);

  useEffect(() => {
    valuesRef.current = values;
  }, [values]);

  useEffect(() => {
    autoFilledFieldsRef.current = autoFilledFields;
  }, [autoFilledFields]);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const nidFrontInputRef = useRef<HTMLInputElement | null>(null);
  const nidBackInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setValues(buildInitialValues(initialResident, villageProfile));
    setPhotoPreviewUrl(null);
    setNidFrontPreviewUrl(null);
    setNidBackPreviewUrl(null);
    setResidentConsented(false);
    setSavedNotice(false);
    setErrorMessage(null);
    setNoIdCard(
      initialResident
        ? !initialResident.id_type &&
            !initialResident.id_number &&
            !initialResident.nid_front_file_id &&
            !initialResident.nid_back_file_id
        : false
    );
    setReadingSide(null);
    setOcrProgress(0);
    setOcrNotice(null);
    setIdExpiredDate(null);
    setAutoFilledFields(new Set());
    setIdDetailsChecked(false);
    userEditedFieldsRef.current = new Set();
    ocrRunIdRef.current++;
  }, [initialResident, villageProfile]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    return () => {
      if (nidFrontPreviewUrl) URL.revokeObjectURL(nidFrontPreviewUrl);
    };
  }, [nidFrontPreviewUrl]);

  useEffect(() => {
    return () => {
      if (nidBackPreviewUrl) URL.revokeObjectURL(nidBackPreviewUrl);
    };
  }, [nidBackPreviewUrl]);

  function clearAutoFillHighlight(field: keyof ResidentFormValues) {
    userEditedFieldsRef.current.add(field);
    setAutoFilledFields((prev) => {
      if (!prev.has(field)) return prev;
      const next = new Set(prev);
      next.delete(field);
      return next;
    });
  }

  function updateField<K extends keyof ResidentFormValues>(
    field: K,
    value: ResidentFormValues[K],
    options?: { fromUser?: boolean }
  ) {
    const fromUser = options?.fromUser ?? true;
    setValues((prev) => ({ ...prev, [field]: value }));
    if (fromUser) {
      clearAutoFillHighlight(field);
    }
    if (savedNotice) setSavedNotice(false);
  }

  function handleDobChange(dob: string) {
    clearAutoFillHighlight('date_of_birth');
    setValues((prev) => {
      const next = { ...prev, date_of_birth: dob };
      if (dob) {
        const computedAge = calculateAgeFromDob(dob);
        if (computedAge) {
          next.age = computedAge;
        }
      }
      return next;
    });
    if (savedNotice) setSavedNotice(false);
  }

  function handleResidentialToggle(option: Exclude<ResidentialStatus, ''>) {
    setValues((prev) => ({
      ...prev,
      residential_status: prev.residential_status === option ? '' : option,
    }));
    if (savedNotice) setSavedNotice(false);
  }

  async function runIdOcr(file: File, side: 'front' | 'back') {
    const runId = ++ocrRunIdRef.current;
    setReadingSide(side);
    setOcrProgress(0);
    setOcrNotice(null);

    try {
      const rawText = await readIdImageText(file, (percent) => {
        if (ocrRunIdRef.current === runId) {
          setOcrProgress(percent);
        }
      });

      if (ocrRunIdRef.current !== runId) return;

      if (side === 'front') {
        const parsed = parseIdFrontText(rawText);

        if (parsed.is_expired && parsed.expiry_date) {
          setIdExpiredDate(parsed.expiry_date);
        } else if (parsed.expiry_date) {
          setIdExpiredDate(null);
        }

        const extractedEntries: Array<[keyof ResidentFormValues, string]> = [];
        if (parsed.nin) extractedEntries.push(['nin', parsed.nin]);
        if (parsed.card_number) extractedEntries.push(['id_number', parsed.card_number]);
        if (parsed.sex) extractedEntries.push(['sex', parsed.sex]);
        if (parsed.date_of_birth) extractedEntries.push(['date_of_birth', parsed.date_of_birth]);
        if (parsed.age) extractedEntries.push(['age', parsed.age]);
        if (parsed.name) extractedEntries.push(['name', parsed.name]);
        if (parsed.nationality) extractedEntries.push(['nationality', parsed.nationality]);

        if (parsed.foundCount === 0 && !parsed.expiry_date) {
          setOcrNotice('Could not read the ID. Please type the details.');
          return;
        }

        const currentValues = valuesRef.current;
        const currentAutoFilled = autoFilledFieldsRef.current;
        const updates: Partial<ResidentFormValues> = {};
        const newlyFilled: Array<keyof ResidentFormValues> = [];

        for (const [field, newValue] of extractedEntries) {
          if (userEditedFieldsRef.current.has(field)) continue;
          if (field === 'residential_status') continue;

          const currentVal = String(currentValues[field] ?? '').trim();
          const isDefaultNationality =
            field === 'nationality' &&
            !isEditing &&
            currentVal === 'Ugandan' &&
            newValue === 'Ugandan';
          const wasPreviouslyAutoFilled = currentAutoFilled.has(field);

          if (currentVal.length === 0 || isDefaultNationality || wasPreviouslyAutoFilled) {
            updates[field] = newValue;
            newlyFilled.push(field);
          }
        }

        if (newlyFilled.length > 0) {
          setValues((prev) => ({ ...prev, ...updates }));
          setAutoFilledFields((prev) => {
            const next = new Set(prev);
            for (const f of newlyFilled) next.add(f);
            return next;
          });
          setIdDetailsChecked(false);
        } else if (parsed.foundCount === 0) {
          setOcrNotice('Could not read the ID. Please type the details.');
        }
      } else {
        const parsed = parseIdBackText(rawText);
        if (parsed.foundCount === 0) {
          setOcrNotice('Could not read the ID. Please type the details.');
          return;
        }

        const backEntries: Array<[keyof ResidentFormValues, string]> = [];
        if (parsed.village) backEntries.push(['village', parsed.village]);
        if (parsed.parish) backEntries.push(['parish', parsed.parish]);
        if (parsed.sub_county) backEntries.push(['sub_county', parsed.sub_county]);
        if (parsed.district_of_origin) {
          backEntries.push(['district_of_origin', parsed.district_of_origin]);
        }

        const currentValues = valuesRef.current;
        const updates: Partial<ResidentFormValues> = {};
        const newlyFilled: Array<keyof ResidentFormValues> = [];

        for (const [field, newValue] of backEntries) {
          if (userEditedFieldsRef.current.has(field)) continue;
          if (field === 'residential_status') continue;
          // Back of the card: only fill when the form field is currently empty
          if (String(currentValues[field] ?? '').trim().length > 0) continue;
          updates[field] = newValue;
          newlyFilled.push(field);
        }

        if (newlyFilled.length > 0) {
          setValues((prev) => ({ ...prev, ...updates }));
          setAutoFilledFields((prev) => {
            const next = new Set(prev);
            for (const f of newlyFilled) next.add(f);
            return next;
          });
          setIdDetailsChecked(false);
        }
      }
    } catch {
      if (ocrRunIdRef.current === runId) {
        setOcrNotice('Could not read the ID. Please type the details.');
      }
    } finally {
      if (ocrRunIdRef.current === runId) {
        setReadingSide(null);
      }
    }
  }

  async function handleFileUpload(
    event: ChangeEvent<HTMLInputElement>,
    kind: 'photo' | 'nid_front' | 'nid_back'
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setSavedNotice(false);

    const ocrAllowed = isOcrSupportedIdType(valuesRef.current.id_type);

    const preview = URL.createObjectURL(file);
    if (kind === 'photo') {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      setPhotoPreviewUrl(preview);
      setUploadingPhoto(true);
    } else if (kind === 'nid_front') {
      if (nidFrontPreviewUrl) URL.revokeObjectURL(nidFrontPreviewUrl);
      setNidFrontPreviewUrl(preview);
      setUploadingNidFront(true);
      // Only run Tesseract OCR for National ID or Old National ID
      if (ocrAllowed) {
        void runIdOcr(file, 'front');
      }
    } else {
      if (nidBackPreviewUrl) URL.revokeObjectURL(nidBackPreviewUrl);
      setNidBackPreviewUrl(preview);
      setUploadingNidBack(true);
      // Only run Tesseract OCR for National ID or Old National ID
      if (ocrAllowed) {
        void runIdOcr(file, 'back');
      }
    }

    try {
      const fileId = await uploadTelegramFile(file);
      if (kind === 'photo') {
        updateField('photo_file_id', fileId, { fromUser: false });
      } else if (kind === 'nid_front') {
        updateField('nid_front_file_id', fileId, { fromUser: false });
      } else {
        updateField('nid_back_file_id', fileId, { fromUser: false });
      }
    } catch (err) {
      URL.revokeObjectURL(preview);
      if (kind === 'photo') {
        setPhotoPreviewUrl(null);
      } else if (kind === 'nid_front') {
        setNidFrontPreviewUrl(null);
      } else {
        setNidBackPreviewUrl(null);
      }
      const label =
        kind === 'photo'
          ? 'Photo upload failed'
          : kind === 'nid_front'
          ? 'ID Card (Front) upload failed'
          : 'ID Card (Back) upload failed';
      setErrorMessage(
        `${label}: ${err instanceof Error ? err.message : 'Please check your connection and try again.'}`
      );
    } finally {
      if (kind === 'photo') {
        setUploadingPhoto(false);
      } else if (kind === 'nid_front') {
        setUploadingNidFront(false);
      } else {
        setUploadingNidBack(false);
      }
    }
  }

  function handleToggleNoIdCard() {
    setNoIdCard((prev) => {
      const next = !prev;
      if (next) {
        ocrRunIdRef.current++;
        setReadingSide(null);
        setOcrProgress(0);
        setOcrNotice(null);
        setIdExpiredDate(null);
      }
      return next;
    });
    if (errorMessage) setErrorMessage(null);
    if (savedNotice) setSavedNotice(false);
  }

  function handleIdTypeChange(nextType: string) {
    updateField('id_type', nextType);
    if (!isOcrSupportedIdType(nextType)) {
      ocrRunIdRef.current++;
      setReadingSide(null);
      setOcrProgress(0);
      setOcrNotice(null);
      setIdExpiredDate(null);
    }
  }

  function handleResetNew() {
    setValues(buildInitialValues(null, villageProfile));
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    if (nidFrontPreviewUrl) URL.revokeObjectURL(nidFrontPreviewUrl);
    if (nidBackPreviewUrl) URL.revokeObjectURL(nidBackPreviewUrl);
    setPhotoPreviewUrl(null);
    setNidFrontPreviewUrl(null);
    setNidBackPreviewUrl(null);
    setResidentConsented(false);
    setSavedNotice(false);
    setErrorMessage(null);
    setNoIdCard(false);
    setReadingSide(null);
    setOcrProgress(0);
    setOcrNotice(null);
    setIdExpiredDate(null);
    setAutoFilledFields(new Set());
    setIdDetailsChecked(false);
    userEditedFieldsRef.current = new Set();
    ocrRunIdRef.current++;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSavedNotice(false);

    if (isReadOnly) {
      setErrorMessage(SUBSCRIPTION_EXPIRED_SAVE_ERROR);
      return;
    }

    if (!values.name.trim()) {
      setErrorMessage('Please enter the resident full name before saving.');
      return;
    }

    if (uploadingPhoto || (!noIdCard && (uploadingNidFront || uploadingNidBack))) {
      setErrorMessage('Please wait for all photo and ID uploads to finish.');
      return;
    }

    if (!isEditing && !noIdCard && !values.nid_front_file_id) {
      setErrorMessage(
        'Please upload the ID Card (Front) photo, or tick "Resident has no ID card".'
      );
      return;
    }

    if (!isEditing && !residentConsented) {
      setErrorMessage(
        'Please confirm that the resident (or parent/guardian) has consented before saving.'
      );
      return;
    }

    if (autoFilledFields.size > 0 && !idDetailsChecked) {
      setErrorMessage('Please check these details against the ID before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload = formValuesToPayload(
        noIdCard
          ? {
              ...values,
              id_type: '',
              id_number: '',
              nid_front_file_id: '',
              nid_back_file_id: '',
            }
          : values
      );

      if (isEditing && initialResident?.id !== undefined) {
        const { data, error } = await supabase
          .from('residents')
          .update(payload)
          .eq('id', initialResident.id)
          .select()
          .single();

        if (error) {
          throw error;
        }

        setSavedNotice(true);
        onSaved(data as Resident);
      } else {
        const { data, error } = await supabase
          .from('residents')
          .insert(payload)
          .select()
          .single();

        if (error) {
          throw error;
        }

        setSavedNotice(true);
        onSaved(data as Resident);
      }
    } catch (err) {
      const { message, isSubscriptionError } = getSaveErrorMessage(
        err,
        'Could not save resident record. Please try again.'
      );
      if (isSubscriptionError) {
        onSubscriptionExpired?.();
      }
      setErrorMessage(message);
    } finally {
      setSaving(false);
    }
  }

  const hasAutoFilled = autoFilledFields.size > 0;
  const inputClass =
    'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]';
  const autoFilledInputClass =
    'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#EAB308] bg-[#FEF9C3] text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#CA8A04] focus:border-[#CA8A04]';
  const getInputClass = (field: keyof ResidentFormValues, mono = false) => {
    const base = autoFilledFields.has(field) ? autoFilledInputClass : inputClass;
    return mono ? `${base} font-mono` : base;
  };
  const labelClass = 'block text-sm font-semibold text-[#18201D] mb-1.5';
  const renderLabel = (htmlFor: string, text: string, field: keyof ResidentFormValues) => (
    <label htmlFor={htmlFor} className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#18201D] mb-1.5">
      <span>{text}</span>
      {autoFilledFields.has(field) && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#FEF08A] border border-[#EAB308]/60 text-[11px] font-bold text-[#854D0E] leading-none">
          From ID
        </span>
      )}
    </label>
  );

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="hidden md:inline-flex items-center gap-2 text-sm font-semibold text-[#14532D] hover:underline mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isEditing ? 'Back to Resident Details' : 'Back to Dashboard'}</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#18201D]">
            {isEditing ? 'Edit Resident Record' : 'Register Resident'}
          </h1>
          <p className="text-sm text-[#55605B] mt-1">
            {isEditing
              ? 'Update the resident details below and tap Save.'
              : 'Fill in the resident details below and tap Save.'}
          </p>
        </div>

        {!isEditing && savedNotice && (
          <button
            type="button"
            onClick={handleResetNew}
            className="min-h-[46px] px-5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-sm flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Register Another Resident</span>
          </button>
        )}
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
        {/* Registration Header & Card Details */}
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#18201D] pb-3 mb-5 border-b border-[#EFECE4]">
            01. Registration &amp; Card Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="registration_date" className={labelClass}>
                Registration Date
              </label>
              <input
                id="registration_date"
                type="date"
                value={values.registration_date}
                onChange={(e) => updateField('registration_date', e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="vlg_card_no" className={labelClass}>
                VLG Card No.
              </label>
              <input
                id="vlg_card_no"
                type="text"
                value={values.vlg_card_no}
                onChange={(e) => updateField('vlg_card_no', e.target.value)}
                placeholder="e.g. VLG-0042"
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Photo & ID Section */}
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="text-lg font-bold text-[#18201D] pb-3 border-b border-[#EFECE4]">
            02. Photo &amp; ID
          </h2>

          {/* Resident has no ID card toggle */}
          <button
            type="button"
            role="checkbox"
            aria-checked={noIdCard}
            onClick={handleToggleNoIdCard}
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

          {/* ID Type & ID Number (hidden when no ID card) */}
          {!noIdCard && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="id_type" className={labelClass}>
                  ID Type
                </label>
                <select
                  id="id_type"
                  value={values.id_type}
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
                {renderLabel('id_number', 'ID Number', 'id_number')}
                <input
                  id="id_number"
                  type="text"
                  value={values.id_number}
                  onChange={(e) => updateField('id_number', e.target.value)}
                  placeholder="Card / document number"
                  className={getInputClass('id_number', true)}
                />
              </div>
            </div>
          )}

          <div
            className={`grid grid-cols-1 gap-6 ${
              noIdCard ? 'md:grid-cols-1 max-w-sm' : 'md:grid-cols-3'
            }`}
          >
            {/* Resident Photo Upload */}
            <div className="flex flex-col gap-3">
              <span className="text-sm font-semibold text-[#18201D]">Resident Photo</span>
              <TelegramImage
                fileId={values.photo_file_id}
                localPreviewUrl={photoPreviewUrl}
                alt="Resident photo"
                emptyLabel="No photo uploaded"
                className="w-full h-48 rounded-xl"
              />
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleFileUpload(e, 'photo')}
                className="sr-only"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#18201D] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {uploadingPhoto ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      <span>{values.photo_file_id ? 'Replace Photo' : 'Upload Photo'}</span>
                    </>
                  )}
                </button>
                {(values.photo_file_id || photoPreviewUrl) && !uploadingPhoto && (
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() => {
                      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
                      setPhotoPreviewUrl(null);
                      updateField('photo_file_id', '');
                    }}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* ID Card (Front) Upload */}
            {!noIdCard && (
              <div className="flex flex-col gap-3">
                <span className="text-sm font-semibold text-[#18201D]">
                  ID Card (Front){!isEditing ? ' *' : ''}
                </span>
                <TelegramImage
                  fileId={values.nid_front_file_id}
                  localPreviewUrl={nidFrontPreviewUrl}
                  alt="ID card front"
                  emptyLabel="No front ID photo uploaded"
                  fit="contain"
                  className="w-full h-48 rounded-xl"
                />
                <input
                  ref={nidFrontInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, 'nid_front')}
                  className="sr-only"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingNidFront}
                    onClick={() => nidFrontInputRef.current?.click()}
                    className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#18201D] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {uploadingNidFront ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        <span>
                          {values.nid_front_file_id ? 'Replace Front' : 'Upload Front'}
                        </span>
                      </>
                    )}
                  </button>
                  {(values.nid_front_file_id || nidFrontPreviewUrl) && !uploadingNidFront && (
                    <button
                      type="button"
                      aria-label="Remove ID card front"
                      onClick={() => {
                        if (nidFrontPreviewUrl) URL.revokeObjectURL(nidFrontPreviewUrl);
                        setNidFrontPreviewUrl(null);
                        updateField('nid_front_file_id', '', { fromUser: false });
                      }}
                      className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#55605B] leading-snug">
                  Lay the card flat, use good light, avoid glare, fill the frame.
                </p>
              </div>
            )}

            {/* ID Card (Back) Upload — Optional */}
            {!noIdCard && (
              <div className="flex flex-col gap-3">
                <span className="text-sm font-semibold text-[#18201D]">
                  ID Card (Back) <span className="font-normal text-[#55605B]">(Optional)</span>
                </span>
                <TelegramImage
                  fileId={values.nid_back_file_id}
                  localPreviewUrl={nidBackPreviewUrl}
                  alt="ID card back"
                  emptyLabel="No back ID photo uploaded"
                  fit="contain"
                  className="w-full h-48 rounded-xl"
                />
                <input
                  ref={nidBackInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, 'nid_back')}
                  className="sr-only"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingNidBack}
                    onClick={() => nidBackInputRef.current?.click()}
                    className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#18201D] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {uploadingNidBack ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        <span>
                          {values.nid_back_file_id ? 'Replace Back' : 'Upload Back (Optional)'}
                        </span>
                      </>
                    )}
                  </button>
                  {(values.nid_back_file_id || nidBackPreviewUrl) && !uploadingNidBack && (
                    <button
                      type="button"
                      aria-label="Remove ID card back"
                      onClick={() => {
                        if (nidBackPreviewUrl) URL.revokeObjectURL(nidBackPreviewUrl);
                        setNidBackPreviewUrl(null);
                        updateField('nid_back_file_id', '', { fromUser: false });
                      }}
                      className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#55605B] leading-snug">
                  Lay the card flat, use good light, avoid glare, fill the frame.
                </p>
              </div>
            )}
          </div>

          {/* Reading ID Progress Bar */}
          {!noIdCard && readingSide && (
            <div
              role="status"
              className="rounded-xl bg-[#F4F6F3] border border-[#DCE3DB] p-4 space-y-2.5"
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

          {/* Neutral Expired ID Note (never blocks saving) */}
          {!noIdCard && idExpiredDate && (
            <p className="text-xs sm:text-sm text-[#55605B]">
              ID expired on {formatIdExpiryDate(idExpiredDate)}. Update when the new one arrives.
            </p>
          )}

          {/* OCR Could Not Read Notice */}
          {!noIdCard && ocrNotice && !readingSide && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-xl bg-[#FEF3C7] border border-[#FCD34D] px-4 py-3.5 text-sm font-medium text-[#92400E]"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{ocrNotice}</span>
            </div>
          )}

          {/* Auto-filled Verification Banner (shown only when something was auto-filled) */}
          {hasAutoFilled && (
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
                className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border text-left font-semibold text-sm flex items-center gap-3 transition-colors cursor-pointer ${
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
        </section>

        {/* Personal */}
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#18201D] pb-3 mb-5 border-b border-[#EFECE4]">
            03. Personal
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              {renderLabel('name', 'Full Name *', 'name')}
              <input
                id="name"
                type="text"
                required
                value={values.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Surname and given names"
                className={getInputClass('name')}
              />
            </div>

            <div>
              {renderLabel('sex', 'Sex', 'sex')}
              <select
                id="sex"
                value={values.sex}
                onChange={(e) => updateField('sex', e.target.value)}
                className={getInputClass('sex')}
              >
                <option value="">Select sex</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>

            <div>
              {renderLabel('date_of_birth', 'Date of Birth', 'date_of_birth')}
              <input
                id="date_of_birth"
                type="date"
                value={values.date_of_birth}
                onChange={(e) => handleDobChange(e.target.value)}
                className={getInputClass('date_of_birth', true)}
              />
            </div>

            <div>
              {renderLabel('age', 'Age', 'age')}
              <input
                id="age"
                type="number"
                min={0}
                max={130}
                inputMode="numeric"
                value={values.age}
                onChange={(e) => updateField('age', e.target.value)}
                placeholder="Years"
                className={getInputClass('age', true)}
              />
            </div>

            <div>
              {renderLabel('nin', 'NIN', 'nin')}
              <input
                id="nin"
                type="text"
                value={values.nin}
                onChange={(e) => updateField('nin', e.target.value.toUpperCase())}
                placeholder="National ID Number"
                className={getInputClass('nin', true)}
              />
            </div>

            <div>
              <label htmlFor="tel" className={labelClass}>
                Telephone (Tel)
              </label>
              <input
                id="tel"
                type="tel"
                inputMode="tel"
                value={values.tel}
                onChange={(e) => updateField('tel', e.target.value)}
                placeholder="07..."
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              {renderLabel('nationality', 'Nationality', 'nationality')}
              <input
                id="nationality"
                type="text"
                value={values.nationality}
                onChange={(e) => updateField('nationality', e.target.value)}
                placeholder="e.g. Ugandan"
                className={getInputClass('nationality')}
              />
            </div>

            <div>
              <label htmlFor="religion" className={labelClass}>
                Religion
              </label>
              <input
                id="religion"
                type="text"
                value={values.religion}
                onChange={(e) => updateField('religion', e.target.value)}
                placeholder="e.g. Christian, Muslim"
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* Spouse */}
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#18201D] pb-3 mb-5 border-b border-[#EFECE4]">
            04. Spouse &amp; Dependants
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="spouse_name" className={labelClass}>
                Spouse Name
              </label>
              <input
                id="spouse_name"
                type="text"
                value={values.spouse_name}
                onChange={(e) => updateField('spouse_name', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="spouse_tel" className={labelClass}>
                Spouse Tel
              </label>
              <input
                id="spouse_tel"
                type="tel"
                inputMode="tel"
                value={values.spouse_tel}
                onChange={(e) => updateField('spouse_tel', e.target.value)}
                placeholder="07..."
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="no_of_dependants" className={labelClass}>
                No. of Dependants
              </label>
              <input
                id="no_of_dependants"
                type="number"
                min={0}
                inputMode="numeric"
                value={values.no_of_dependants}
                onChange={(e) => updateField('no_of_dependants', e.target.value)}
                placeholder="0"
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Origin */}
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-5 border-b border-[#EFECE4]">
            <h2 className="text-lg font-bold text-[#18201D]">
              05. Origin
            </h2>
            <p className="text-xs font-medium text-[#55605B]">
              Pre-filled from your village. Change it if the resident comes from elsewhere.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              {renderLabel('district_of_origin', 'District of Origin', 'district_of_origin')}
              <input
                id="district_of_origin"
                type="text"
                value={values.district_of_origin}
                onChange={(e) => updateField('district_of_origin', e.target.value)}
                className={getInputClass('district_of_origin')}
              />
            </div>
            <div>
              {renderLabel(
                'sub_county',
                villageProfile.area_type ? `Sub-County (${villageProfile.area_type})` : 'Sub-County',
                'sub_county'
              )}
              <input
                id="sub_county"
                type="text"
                value={values.sub_county}
                onChange={(e) => updateField('sub_county', e.target.value)}
                className={getInputClass('sub_county')}
              />
            </div>
            <div>
              {renderLabel('parish', 'Parish', 'parish')}
              <input
                id="parish"
                type="text"
                value={values.parish}
                onChange={(e) => updateField('parish', e.target.value)}
                className={getInputClass('parish')}
              />
            </div>
            <div>
              {renderLabel('village', 'Village', 'village')}
              <input
                id="village"
                type="text"
                value={values.village}
                onChange={(e) => updateField('village', e.target.value)}
                className={getInputClass('village')}
              />
            </div>
          </div>
        </section>

        {/* Work */}
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#18201D] pb-3 mb-5 border-b border-[#EFECE4]">
            06. Work
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="occupation" className={labelClass}>
                Occupation
              </label>
              <input
                id="occupation"
                type="text"
                value={values.occupation}
                onChange={(e) => updateField('occupation', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="employer" className={labelClass}>
                Employer
              </label>
              <input
                id="employer"
                type="text"
                value={values.employer}
                onChange={(e) => updateField('employer', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="place_of_work" className={labelClass}>
                Place of Work
              </label>
              <input
                id="place_of_work"
                type="text"
                value={values.place_of_work}
                onChange={(e) => updateField('place_of_work', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="work_tel" className={labelClass}>
                Work Tel
              </label>
              <input
                id="work_tel"
                type="tel"
                inputMode="tel"
                value={values.work_tel}
                onChange={(e) => updateField('work_tel', e.target.value)}
                placeholder="07..."
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Next of Kin */}
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#18201D] pb-3 mb-5 border-b border-[#EFECE4]">
            07. Next of Kin
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="next_of_kin" className={labelClass}>
                Next of Kin Name
              </label>
              <input
                id="next_of_kin"
                type="text"
                value={values.next_of_kin}
                onChange={(e) => updateField('next_of_kin', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="kin_relationship" className={labelClass}>
                Relationship
              </label>
              <input
                id="kin_relationship"
                type="text"
                value={values.kin_relationship}
                onChange={(e) => updateField('kin_relationship', e.target.value)}
                placeholder="e.g. Brother, Mother, Spouse"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="kin_resident_of" className={labelClass}>
                Resident Of
              </label>
              <input
                id="kin_resident_of"
                type="text"
                value={values.kin_resident_of}
                onChange={(e) => updateField('kin_resident_of', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="kin_tel" className={labelClass}>
                Next of Kin Tel
              </label>
              <input
                id="kin_tel"
                type="tel"
                inputMode="tel"
                value={values.kin_tel}
                onChange={(e) => updateField('kin_tel', e.target.value)}
                placeholder="07..."
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Residential Status */}
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#18201D] pb-3 mb-5 border-b border-[#EFECE4]">
            08. Residential Status
          </h2>

          <div className="mb-5">
            <span className="block text-sm font-semibold text-[#18201D] mb-2">
              Tick one option only
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {RESIDENTIAL_OPTIONS.map((option) => {
                const isSelected = values.residential_status === option;
                return (
                  <button
                    key={option}
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    onClick={() => handleResidentialToggle(option)}
                    className={`min-h-[52px] px-4 py-3 rounded-xl border text-left font-semibold text-base flex items-center gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#EEF5F0] border-[#14532D] text-[#14532D]'
                        : 'bg-white border-[#D4D0C5] text-[#18201D] hover:bg-[#F8F7F4]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#14532D] border-[#14532D] text-white'
                          : 'bg-white border-[#9CA3AF]'
                      }`}
                    >
                      {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                    </span>
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="resident_at" className={labelClass}>
                Resident At
              </label>
              <input
                id="resident_at"
                type="text"
                value={values.resident_at}
                onChange={(e) => updateField('resident_at', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="landlord_name" className={labelClass}>
                Landlord Name
              </label>
              <input
                id="landlord_name"
                type="text"
                value={values.landlord_name}
                onChange={(e) => updateField('landlord_name', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="landlord_tel" className={labelClass}>
                Landlord Tel
              </label>
              <input
                id="landlord_tel"
                type="tel"
                inputMode="tel"
                value={values.landlord_tel}
                onChange={(e) => updateField('landlord_tel', e.target.value)}
                placeholder="07..."
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="house_no" className={labelClass}>
                House No.
              </label>
              <input
                id="house_no"
                type="text"
                value={values.house_no}
                onChange={(e) => updateField('house_no', e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="plot_no" className={labelClass}>
                Plot No.
              </label>
              <input
                id="plot_no"
                type="text"
                value={values.plot_no}
                onChange={(e) => updateField('plot_no', e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Parent / Guardian */}
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#18201D] pb-3 mb-5 border-b border-[#EFECE4]">
            09. Parent / Guardian
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="guardian_name" className={labelClass}>
                Guardian Name
              </label>
              <input
                id="guardian_name"
                type="text"
                value={values.guardian_name}
                onChange={(e) => updateField('guardian_name', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="guardian_tel" className={labelClass}>
                Guardian Tel
              </label>
              <input
                id="guardian_tel"
                type="tel"
                inputMode="tel"
                value={values.guardian_tel}
                onChange={(e) => updateField('guardian_tel', e.target.value)}
                placeholder="07..."
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="guardian_village" className={labelClass}>
                Guardian Village
              </label>
              <input
                id="guardian_village"
                type="text"
                value={values.guardian_village}
                onChange={(e) => updateField('guardian_village', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="guardian_parish" className={labelClass}>
                Guardian Parish
              </label>
              <input
                id="guardian_parish"
                type="text"
                value={values.guardian_parish}
                onChange={(e) => updateField('guardian_parish', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="guardian_sub_county" className={labelClass}>
                Guardian Sub-County
              </label>
              <input
                id="guardian_sub_county"
                type="text"
                value={values.guardian_sub_county}
                onChange={(e) => updateField('guardian_sub_county', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="guardian_district" className={labelClass}>
                Guardian District
              </label>
              <input
                id="guardian_district"
                type="text"
                value={values.guardian_district}
                onChange={(e) => updateField('guardian_district', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* Resident Consent Notice */}
        {!isEditing && (
          <section className="bg-white border border-[#D4D0C5] rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-[#18201D]">
              10. Resident Consent Notice
            </h2>
            <p className="text-sm text-[#2D3833] leading-relaxed">
              The information collected on this form (including photo and National ID) is kept in
              the official Local Council I village register for community administration, security
              and service delivery. Only authorized LC officers can access it. It will not be sold
              or used for advertising, and records for anyone under 18 require a parent or
              guardian&apos;s consent. Residents may ask the LC1 Chairperson to see, correct, or
              delete their information.
            </p>

            <button
              type="button"
              role="checkbox"
              aria-checked={residentConsented}
              onClick={() => {
                setResidentConsented((prev) => !prev);
                if (errorMessage) setErrorMessage(null);
              }}
              className={`w-full min-h-[56px] px-4 py-3.5 rounded-xl border text-left font-semibold text-sm sm:text-base flex items-center gap-3 transition-colors cursor-pointer ${
                residentConsented
                  ? 'bg-[#EEF5F0] border-[#14532D] text-[#14532D]'
                  : 'bg-[#FAF9F6] border-[#D4D0C5] text-[#18201D] hover:bg-[#F1EFE9]'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                  residentConsented
                    ? 'bg-[#14532D] border-[#14532D] text-white'
                    : 'bg-white border-[#9CA3AF]'
                }`}
              >
                {residentConsented && <Check className="w-4 h-4 stroke-[3]" />}
              </span>
              <span>
                Resident (or parent/guardian) has consented to the collection of this information
              </span>
            </button>
          </section>
        )}

        {/* Save Actions */}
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
          <button
            type="submit"
            disabled={
              isReadOnly ||
              saving ||
              uploadingPhoto ||
              uploadingNidFront ||
              uploadingNidBack ||
              (!isEditing && !residentConsented) ||
              (hasAutoFilled && !idDetailsChecked)
            }
            className="flex-1 min-h-[56px] px-6 py-4 rounded-xl bg-[#14532D] hover:bg-[#166534] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-lg flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-sm"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                <span>{isEditing ? 'Save Changes' : 'Save Resident'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onBack}
            className="min-h-[56px] px-6 py-4 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-base cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </form>
    </main>
  );
}
