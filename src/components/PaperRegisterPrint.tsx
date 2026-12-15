import type { Resident } from '../types/register';
import { TelegramImage } from './TelegramImage';

interface PaperRegisterPrintProps {
  resident: Resident;
}

function PrintField({
  label,
  value,
  className = '',
  mono = false,
}: {
  label: string;
  value: string | number | null | undefined;
  className?: string;
  mono?: boolean;
}) {
  const display = value !== null && value !== undefined && String(value).trim() !== '' ? String(value) : '—';
  return (
    <div className={`border border-black px-2 py-1.5 ${className}`}>
      <div className="text-[8.5px] font-bold uppercase tracking-wider text-black/75 leading-tight">
        {label}
      </div>
      <div className={`text-[11px] font-semibold text-black mt-0.5 leading-snug break-words ${mono ? 'font-mono' : ''}`}>
        {display}
      </div>
    </div>
  );
}

export function PaperRegisterPrint({ resident }: PaperRegisterPrintProps) {
  const status = resident.residential_status || '';

  return (
    <div className="bg-white text-black border-2 border-black p-4 max-w-[210mm] mx-auto">
      {/* Official Header */}
      <div className="border-b-2 border-black pb-3 mb-3 flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest">
            Local Council One (LC1) Civil Registry
          </p>
          <h1 className="text-lg font-bold uppercase tracking-tight mt-0.5">
            National Village Residents&apos; Data Register
          </h1>
        </div>
        <div className="grid grid-cols-2 border border-black shrink-0 min-w-[220px]">
          <div className="border-r border-black px-2.5 py-1.5">
            <div className="text-[8.5px] font-bold uppercase text-black/75">Registration Date</div>
            <div className="text-[11px] font-bold font-mono mt-0.5">
              {resident.registration_date || '—'}
            </div>
          </div>
          <div className="px-2.5 py-1.5">
            <div className="text-[8.5px] font-bold uppercase text-black/75">VLG Card No.</div>
            <div className="text-[11px] font-bold font-mono mt-0.5">
              {resident.vlg_card_no || '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Top Row: Personal Particulars + Photo & Thumbprint */}
      <div className="grid grid-cols-12 gap-2 mb-3">
        <div className="col-span-8">
          <div className="bg-black text-white text-[9.5px] font-bold uppercase tracking-wider px-2 py-1">
            A. Personal Particulars
          </div>
          <div className="grid grid-cols-6 border-l border-r border-b border-black">
            <PrintField label="Full Name" value={resident.name} className="col-span-4 border-t-0 border-l-0" />
            <PrintField label="Sex" value={resident.sex} className="col-span-2 border-t-0 border-l-0 border-r-0" />
            <PrintField label="Date of Birth" value={resident.date_of_birth} mono className="col-span-2 border-t-0 border-l-0" />
            <PrintField label="Age" value={resident.age} mono className="col-span-1 border-t-0 border-l-0" />
            <PrintField label="Nationality" value={resident.nationality} className="col-span-3 border-t-0 border-l-0 border-r-0" />
            <PrintField label="NIN" value={resident.nin} mono className="col-span-3 border-t-0 border-l-0" />
            <PrintField label="Religion" value={resident.religion} className="col-span-1 border-t-0 border-l-0" />
            <PrintField label="Telephone (Tel)" value={resident.tel} mono className="col-span-2 border-t-0 border-l-0 border-r-0 border-b-0" />
          </div>
        </div>

        <div className="col-span-4 grid grid-cols-2 gap-2">
          <div className="border border-black flex flex-col">
            <div className="bg-black text-white text-[8.5px] font-bold uppercase text-center py-0.5">
              Photo
            </div>
            <div className="flex-1 p-1 flex items-center justify-center min-h-[118px]">
              <TelegramImage
                fileId={resident.photo_file_id}
                alt="Resident photo"
                emptyLabel="No Photo"
                className="w-full h-[110px] border-0"
              />
            </div>
          </div>

          <div className="border border-black flex flex-col">
            <div className="bg-black text-white text-[8.5px] font-bold uppercase text-center py-0.5">
              Thumbprint
            </div>
            <div className="flex-1 p-1 flex items-center justify-center min-h-[118px]">
              <TelegramImage
                fileId={resident.thumb_file_id}
                alt="Resident thumbprint"
                emptyLabel="No Thumbprint"
                className="w-full h-[110px] border-0"
              />
            </div>
          </div>
        </div>
      </div>

      {/* B. Spouse & Dependants */}
      <div className="mb-2.5">
        <div className="bg-black text-white text-[9.5px] font-bold uppercase tracking-wider px-2 py-1">
          B. Spouse &amp; Dependants
        </div>
        <div className="grid grid-cols-6">
          <PrintField label="Spouse Name" value={resident.spouse_name} className="col-span-3" />
          <PrintField label="Spouse Tel" value={resident.spouse_tel} mono className="col-span-2 border-l-0" />
          <PrintField label="No. of Dependants" value={resident.no_of_dependants} mono className="col-span-1 border-l-0" />
        </div>
      </div>

      {/* C. Origin */}
      <div className="mb-2.5">
        <div className="bg-black text-white text-[9.5px] font-bold uppercase tracking-wider px-2 py-1">
          C. Place of Origin
        </div>
        <div className="grid grid-cols-4">
          <PrintField label="District of Origin" value={resident.district_of_origin} />
          <PrintField label="Sub-County" value={resident.sub_county} className="border-l-0" />
          <PrintField label="Parish" value={resident.parish} className="border-l-0" />
          <PrintField label="Village" value={resident.village} className="border-l-0" />
        </div>
      </div>

      {/* D. Work */}
      <div className="mb-2.5">
        <div className="bg-black text-white text-[9.5px] font-bold uppercase tracking-wider px-2 py-1">
          D. Work &amp; Employment
        </div>
        <div className="grid grid-cols-4">
          <PrintField label="Occupation" value={resident.occupation} />
          <PrintField label="Employer" value={resident.employer} className="border-l-0" />
          <PrintField label="Place of Work" value={resident.place_of_work} className="border-l-0" />
          <PrintField label="Work Tel" value={resident.work_tel} mono className="border-l-0" />
        </div>
      </div>

      {/* E. Next of Kin */}
      <div className="mb-2.5">
        <div className="bg-black text-white text-[9.5px] font-bold uppercase tracking-wider px-2 py-1">
          E. Next of Kin
        </div>
        <div className="grid grid-cols-4">
          <PrintField label="Next of Kin" value={resident.next_of_kin} />
          <PrintField label="Relationship" value={resident.kin_relationship} className="border-l-0" />
          <PrintField label="Resident Of" value={resident.kin_resident_of} className="border-l-0" />
          <PrintField label="Tel" value={resident.kin_tel} mono className="border-l-0" />
        </div>
      </div>

      {/* F. Residential Status */}
      <div className="mb-2.5">
        <div className="bg-black text-white text-[9.5px] font-bold uppercase tracking-wider px-2 py-1">
          F. Residential Status
        </div>
        <div className="border border-black border-b-0 px-2.5 py-2 flex items-center gap-6 text-[11px] font-bold">
          {(['Ownership', 'Tenant', 'Working Resident'] as const).map((opt) => {
            const checked = status === opt;
            return (
              <div key={opt} className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-4 h-4 border border-black text-[11px] leading-none">
                  {checked ? '✓' : ''}
                </span>
                <span>{opt}</span>
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-5">
          <PrintField label="Resident At" value={resident.resident_at} />
          <PrintField label="Landlord Name" value={resident.landlord_name} className="border-l-0" />
          <PrintField label="House No." value={resident.house_no} mono className="border-l-0" />
          <PrintField label="Plot No." value={resident.plot_no} mono className="border-l-0" />
          <PrintField label="Landlord Tel" value={resident.landlord_tel} mono className="border-l-0" />
        </div>
      </div>

      {/* G. Parent / Guardian */}
      <div className="mb-3">
        <div className="bg-black text-white text-[9.5px] font-bold uppercase tracking-wider px-2 py-1">
          G. Parent / Guardian
        </div>
        <div className="grid grid-cols-6">
          <PrintField label="Guardian Name" value={resident.guardian_name} className="col-span-2" />
          <PrintField label="Guardian Tel" value={resident.guardian_tel} mono className="col-span-1 border-l-0" />
          <PrintField label="Village" value={resident.guardian_village} className="col-span-1 border-l-0" />
          <PrintField label="Parish" value={resident.guardian_parish} className="col-span-1 border-l-0" />
          <PrintField label="Sub-County / District" value={[resident.guardian_sub_county, resident.guardian_district].filter(Boolean).join(', ')} className="col-span-1 border-l-0" />
        </div>
      </div>

      {/* Official Sign-Off */}
      <div className="grid grid-cols-3 gap-4 pt-3 border-t border-black text-[9.5px]">
        <div>
          <div className="h-8 border-b border-black border-dashed" />
          <p className="font-bold uppercase mt-1">Resident Signature</p>
        </div>
        <div>
          <div className="h-8 border-b border-black border-dashed" />
          <p className="font-bold uppercase mt-1">LC1 Chairperson Name &amp; Signature</p>
        </div>
        <div>
          <div className="h-8 border-b border-black border-dashed" />
          <p className="font-bold uppercase mt-1">Official LC1 Stamp &amp; Date</p>
        </div>
      </div>
    </div>
  );
}
