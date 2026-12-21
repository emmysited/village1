import { ArrowLeft } from 'lucide-react';
import { PrivacyPolicyContent, TermsOfUseContent } from './LegalContent';
import type { LegalDoc } from './LegalFooter';

interface LegalPageViewProps {
  doc: LegalDoc;
  onBack: () => void;
}

export function LegalPageView({ doc, onBack }: LegalPageViewProps) {
  const title = doc === 'terms' ? 'Terms of Use' : 'Privacy Policy';

  return (
    <div className="flex-1 bg-[#F8F7F4] flex flex-col">
      <header className="no-print sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-[#E2DFD7]">
        <div className="max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-2 text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <span className="font-display font-bold text-base text-[#18201D] truncate">
            {title}
          </span>
          <div className="w-12" aria-hidden="true" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div className="bg-white border border-[#E2DFD7] rounded-2xl p-6 sm:p-8 shadow-sm">
          {doc === 'terms' ? <TermsOfUseContent /> : <PrivacyPolicyContent />}
        </div>

        <div className="mt-6">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[48px] px-6 py-3 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        </div>
      </main>
    </div>
  );
}
