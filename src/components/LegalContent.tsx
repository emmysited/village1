export const TERMS_VERSION = '1.0';

interface LegalItem {
  heading: string;
  body: string;
}

export const TERMS_ITEMS: LegalItem[] = [
  {
    heading: 'Who may use it.',
    body: 'Only people given a login by the LC1 office. Using the app without permission is not allowed.',
  },
  {
    heading: 'Your login.',
    body: 'Keep your password private. Do not share it. You are responsible for everything done with your login. Tell the LC1 Chairperson at once if you think someone else knows it.',
  },
  {
    heading: 'Allowed use.',
    body: "Use the register only for official village administration, security and service delivery. Do not use residents' information for personal gain, politics, business, or to harass anyone.",
  },
  {
    heading: 'No copying or sharing.',
    body: 'Do not copy, photograph, print or send resident records to anyone, except where the law requires it or the LC1 Chairperson approves in writing.',
  },
  {
    heading: 'Accuracy.',
    body: 'Enter true and correct information. Fix mistakes when you find them.',
  },
  {
    heading: 'Logging out.',
    body: 'Log out when you finish, especially on a shared phone or computer.',
  },
  {
    heading: 'Records of use.',
    body: 'The system may record who logged in and what they did.',
  },
  {
    heading: 'Misuse.',
    body: "Misuse can lead to your login being removed, and to legal action under Uganda's laws.",
  },
  {
    heading: 'Changes.',
    body: 'These terms may change. You will be asked to accept the new version.',
  },
  {
    heading: 'Law.',
    body: 'These terms follow the laws of Uganda.',
  },
];

export const PRIVACY_ITEMS: LegalItem[] = [
  {
    heading: '1. Who we are.',
    body: 'This register is run by the Local Council I of [Village, Parish, Sub-county/Division, District] (the data controller). The app is provided by [Your name/business, contact] (the data processor).',
  },
  {
    heading: '2. What we collect.',
    body: 'Name, sex, date of birth, age, NIN, phone, nationality, religion, spouse and dependants, district and place of origin, work details, next of kin, residential status and landlord details, parent or guardian details, photo and thumbprint.',
  },
  {
    heading: '3. Why we collect it.',
    body: 'To keep an official record of village residents for community administration, security and service delivery.',
  },
  {
    heading: '4. Who can see it.',
    body: 'Only the LC officers who have been given a login. We do not sell your information or use it for advertising. We share it with others only when the law requires it or the resident agrees.',
  },
  {
    heading: '5. How we protect it.',
    body: 'Logins by invitation only. Data is kept on secure servers, some outside Uganda, and protected by access controls. [Lawyer to confirm the cross-border wording.]',
  },
  {
    heading: '6. How long we keep it.',
    body: 'For as long as you live in the village or as the law requires, then it is deleted or archived. [Lawyer to set the period.]',
  },
  {
    heading: '7. Your rights.',
    body: 'You may ask to see, correct or delete your information, or object to how it is used. Write to the LC1 Chairperson: [name, phone, email].',
  },
  {
    heading: '8. Children.',
    body: "Records of anyone under 18 are made only with a parent or guardian's consent.",
  },
  {
    heading: '9. Breaches.',
    body: 'If your data is exposed, we will tell the Personal Data Protection Office as the Data Protection and Privacy Act, 2019 requires. We will tell you where required.',
  },
  {
    heading: '10. Complaints.',
    body: 'You may complain to the LC1 Chairperson, or to the Personal Data Protection Office (https://pdpo.go.ug).',
  },
  {
    heading: '11. Changes.',
    body: 'We will tell users about any new version.',
  },
];

function renderBodyWithLinks(text: string) {
  const url = 'https://pdpo.go.ug';
  if (!text.includes(url)) {
    return text;
  }
  const [before, after] = text.split(url);
  return (
    <>
      {before}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#14532D] font-semibold underline underline-offset-2 hover:text-[#166534]"
      >
        {url}
      </a>
      {after}
    </>
  );
}

export function TermsOfUseContent() {
  return (
    <article className="space-y-4 text-[#18201D]">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#18201D]">
          TERMS OF USE (draft, version 1.0)
        </h2>
        <p className="text-sm font-semibold text-[#55605B] mt-1">
          National Village Residents&apos; Data Register
        </p>
      </div>
      <div className="space-y-3.5 text-sm sm:text-base leading-relaxed">
        {TERMS_ITEMS.map((item) => (
          <p key={item.heading}>
            <span className="font-bold text-[#18201D]">{item.heading}</span>{' '}
            <span className="text-[#2D3833]">{item.body}</span>
          </p>
        ))}
      </div>
    </article>
  );
}

export function PrivacyPolicyContent() {
  return (
    <article className="space-y-4 text-[#18201D]">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#18201D]">
          PRIVACY POLICY (draft, version 1.0)
        </h2>
      </div>
      <div className="space-y-3.5 text-sm sm:text-base leading-relaxed">
        {PRIVACY_ITEMS.map((item) => (
          <p key={item.heading}>
            <span className="font-bold text-[#18201D]">{item.heading}</span>{' '}
            <span className="text-[#2D3833]">{renderBodyWithLinks(item.body)}</span>
          </p>
        ))}
      </div>
    </article>
  );
}
