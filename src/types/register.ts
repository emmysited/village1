export type ResidentialStatus = 'Ownership' | 'Tenant' | 'Working Resident' | '';

export const ID_TYPE_OPTIONS = [
  'National ID',
  'Old National ID',
  'Driving Permit',
  'Passport',
  "Voter's Card",
  'Refugee ID',
  'Student ID',
  'Employee ID',
  'Other',
] as const;

export type IdType = (typeof ID_TYPE_OPTIONS)[number];

export function isOcrSupportedIdType(idType: string | null | undefined): boolean {
  return idType === 'National ID' || idType === 'Old National ID';
}

export interface Resident {
  id?: string | number;
  created_at?: string;
  // Personal
  name: string;
  religion: string | null;
  nationality: string | null;
  nin: string | null;
  age: number | null;
  sex: string | null;
  date_of_birth: string | null;
  tel: string | null;
  // Spouse
  spouse_name: string | null;
  spouse_tel: string | null;
  no_of_dependants: number | null;
  // Origin
  district_of_origin: string | null;
  sub_county: string | null;
  parish: string | null;
  village: string | null;
  // Work
  occupation: string | null;
  employer: string | null;
  place_of_work: string | null;
  work_tel: string | null;
  // Next of kin
  next_of_kin: string | null;
  kin_relationship: string | null;
  kin_resident_of: string | null;
  kin_tel: string | null;
  // Residential status
  residential_status: string | null;
  resident_at: string | null;
  landlord_name: string | null;
  house_no: string | null;
  plot_no: string | null;
  landlord_tel: string | null;
  // Parent / Guardian
  guardian_name: string | null;
  guardian_tel: string | null;
  guardian_village: string | null;
  guardian_parish: string | null;
  guardian_sub_county: string | null;
  guardian_district: string | null;
  // Registration & Files
  registration_date: string | null;
  vlg_card_no: string | null;
  photo_file_id: string | null;
  id_type: string | null;
  id_number: string | null;
  nid_front_file_id: string | null;
  nid_back_file_id: string | null;
}

export interface ResidentFormValues {
  name: string;
  religion: string;
  nationality: string;
  nin: string;
  age: string;
  sex: string;
  date_of_birth: string;
  tel: string;
  spouse_name: string;
  spouse_tel: string;
  no_of_dependants: string;
  district_of_origin: string;
  sub_county: string;
  parish: string;
  village: string;
  occupation: string;
  employer: string;
  place_of_work: string;
  work_tel: string;
  next_of_kin: string;
  kin_relationship: string;
  kin_resident_of: string;
  kin_tel: string;
  residential_status: ResidentialStatus;
  resident_at: string;
  landlord_name: string;
  house_no: string;
  plot_no: string;
  landlord_tel: string;
  guardian_name: string;
  guardian_tel: string;
  guardian_village: string;
  guardian_parish: string;
  guardian_sub_county: string;
  guardian_district: string;
  registration_date: string;
  vlg_card_no: string;
  photo_file_id: string;
  id_type: string;
  id_number: string;
  nid_front_file_id: string;
  nid_back_file_id: string;
}

export type AreaType = 'Sub County' | 'Town Council' | 'Division';

export const AREA_TYPE_OPTIONS: AreaType[] = [
  'Sub County',
  'Town Council',
  'Division',
];

export const EXECUTIVE_POSITIONS = [
  'Chairperson',
  'Vice Chairperson',
  'General Secretary',
  'Secretary Finance',
  'Secretary Security',
  'Secretary Production and Environment',
  'Secretary Information and Education Affairs',
  'Secretary Women and Public',
  'Secretary Youth Affairs',
  'Secretary People with Disability',
  'Secretary Older Persons',
] as const;

export type ExecutivePosition = (typeof EXECUTIVE_POSITIONS)[number];

export interface VillageProfile {
  id?: string;
  created_at?: string;
  region: string;
  district: string;
  county_constituency: string;
  area_type: AreaType;
  area_name: string;
  parish: string;
  village: string;
}

export interface VillageExecutive {
  id?: string;
  profile_id?: string;
  position: ExecutivePosition | string;
  name: string;
  tel: string;
}

export interface LcUpdateRecord {
  id?: string | number;
  created_at?: string;
  resident_id?: string | number | null;
  update_date: string;
  member_no: number;
  member_name: string;
  sex: string | null;
  remarks: string | null;
}

export interface LcMemberDraft {
  member_no: number;
  member_name: string;
  sex: string;
}

export function getTodayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createEmptyResidentForm(): ResidentFormValues {
  return {
    name: '',
    religion: '',
    nationality: 'Ugandan',
    nin: '',
    age: '',
    sex: '',
    date_of_birth: '',
    tel: '',
    spouse_name: '',
    spouse_tel: '',
    no_of_dependants: '',
    district_of_origin: '',
    sub_county: '',
    parish: '',
    village: '',
    occupation: '',
    employer: '',
    place_of_work: '',
    work_tel: '',
    next_of_kin: '',
    kin_relationship: '',
    kin_resident_of: '',
    kin_tel: '',
    residential_status: '',
    resident_at: '',
    landlord_name: '',
    house_no: '',
    plot_no: '',
    landlord_tel: '',
    guardian_name: '',
    guardian_tel: '',
    guardian_village: '',
    guardian_parish: '',
    guardian_sub_county: stringOrEmpty(''),
    guardian_district: '',
    registration_date: getTodayDateInput(),
    vlg_card_no: '',
    photo_file_id: '',
    id_type: 'National ID',
    id_number: '',
    nid_front_file_id: '',
    nid_back_file_id: '',
  };
}

function stringOrEmpty(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  return String(val);
}

export function residentToFormValues(resident: Resident): ResidentFormValues {
  const status = resident.residential_status;
  const normalizedStatus: ResidentialStatus =
    status === 'Ownership' || status === 'Tenant' || status === 'Working Resident'
      ? status
      : '';

  return {
    name: stringOrEmpty(resident.name),
    religion: stringOrEmpty(resident.religion),
    nationality: stringOrEmpty(resident.nationality),
    nin: stringOrEmpty(resident.nin),
    age: stringOrEmpty(resident.age),
    sex: stringOrEmpty(resident.sex),
    date_of_birth: stringOrEmpty(resident.date_of_birth),
    tel: stringOrEmpty(resident.tel),
    spouse_name: stringOrEmpty(resident.spouse_name),
    spouse_tel: stringOrEmpty(resident.spouse_tel),
    no_of_dependants: stringOrEmpty(resident.no_of_dependants),
    district_of_origin: stringOrEmpty(resident.district_of_origin),
    sub_county: stringOrEmpty(resident.sub_county),
    parish: stringOrEmpty(resident.parish),
    village: stringOrEmpty(resident.village),
    occupation: stringOrEmpty(resident.occupation),
    employer: stringOrEmpty(resident.employer),
    place_of_work: stringOrEmpty(resident.place_of_work),
    work_tel: stringOrEmpty(resident.work_tel),
    next_of_kin: stringOrEmpty(resident.next_of_kin),
    kin_relationship: stringOrEmpty(resident.kin_relationship),
    kin_resident_of: stringOrEmpty(resident.kin_resident_of),
    kin_tel: stringOrEmpty(resident.kin_tel),
    residential_status: normalizedStatus,
    resident_at: stringOrEmpty(resident.resident_at),
    landlord_name: stringOrEmpty(resident.landlord_name),
    house_no: stringOrEmpty(resident.house_no),
    plot_no: stringOrEmpty(resident.plot_no),
    landlord_tel: stringOrEmpty(resident.landlord_tel),
    guardian_name: stringOrEmpty(resident.guardian_name),
    guardian_tel: stringOrEmpty(resident.guardian_tel),
    guardian_village: stringOrEmpty(resident.guardian_village),
    guardian_parish: stringOrEmpty(resident.guardian_parish),
    guardian_sub_county: stringOrEmpty(resident.guardian_sub_county),
    guardian_district: stringOrEmpty(resident.guardian_district),
    registration_date: stringOrEmpty(resident.registration_date) || getTodayDateInput(),
    vlg_card_no: stringOrEmpty(resident.vlg_card_no),
    photo_file_id: stringOrEmpty(resident.photo_file_id),
    id_type: stringOrEmpty(resident.id_type),
    id_number: stringOrEmpty(resident.id_number),
    nid_front_file_id: stringOrEmpty(resident.nid_front_file_id),
    nid_back_file_id: stringOrEmpty(resident.nid_back_file_id),
  };
}

function toNullableText(val: string): string | null {
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toNullableInt(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

export function formValuesToPayload(values: ResidentFormValues): Omit<Resident, 'id' | 'created_at'> {
  return {
    name: values.name.trim(),
    religion: toNullableText(values.religion),
    nationality: toNullableText(values.nationality),
    nin: toNullableText(values.nin),
    age: toNullableInt(values.age),
    sex: toNullableText(values.sex),
    date_of_birth: toNullableText(values.date_of_birth),
    tel: toNullableText(values.tel),
    spouse_name: toNullableText(values.spouse_name),
    spouse_tel: toNullableText(values.spouse_tel),
    no_of_dependants: toNullableInt(values.no_of_dependants),
    district_of_origin: toNullableText(values.district_of_origin),
    sub_county: toNullableText(values.sub_county),
    parish: toNullableText(values.parish),
    village: toNullableText(values.village),
    occupation: toNullableText(values.occupation),
    employer: toNullableText(values.employer),
    place_of_work: toNullableText(values.place_of_work),
    work_tel: toNullableText(values.work_tel),
    next_of_kin: toNullableText(values.next_of_kin),
    kin_relationship: toNullableText(values.kin_relationship),
    kin_resident_of: toNullableText(values.kin_resident_of),
    kin_tel: toNullableText(values.kin_tel),
    residential_status: toNullableText(values.residential_status),
    resident_at: toNullableText(values.resident_at),
    landlord_name: toNullableText(values.landlord_name),
    house_no: toNullableText(values.house_no),
    plot_no: toNullableText(values.plot_no),
    landlord_tel: toNullableText(values.landlord_tel),
    guardian_name: toNullableText(values.guardian_name),
    guardian_tel: toNullableText(values.guardian_tel),
    guardian_village: toNullableText(values.guardian_village),
    guardian_parish: toNullableText(values.guardian_parish),
    guardian_sub_county: toNullableText(values.guardian_sub_county),
    guardian_district: toNullableText(values.guardian_district),
    registration_date: toNullableText(values.registration_date),
    vlg_card_no: toNullableText(values.vlg_card_no),
    photo_file_id: toNullableText(values.photo_file_id),
    id_type: toNullableText(values.id_type),
    id_number: toNullableText(values.id_number),
    nid_front_file_id: toNullableText(values.nid_front_file_id),
    nid_back_file_id: toNullableText(values.nid_back_file_id),
  };
}
