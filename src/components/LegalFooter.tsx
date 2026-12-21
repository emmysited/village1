export type LegalDoc = 'terms' | 'privacy';

interface LegalFooterProps {
  onOpenLegal: (doc: LegalDoc) => void;
}

export function LegalFooter({ onOpenLegal }: LegalFooterProps) {
  return (
    <footer className="no-print border-t border-[#E2DFD7] bg-[#F8F7F4] py-5 px-4 sm:px-6 mt-auto">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm text-[#55605B]">
        <span>National Village Residents&apos; Data Register</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="min-h-[40px] px-1 hover:text-[#14532D] underline underline-offset-4 transition-colors cursor-pointer"
          >
            Terms of Use
          </button>
          <span aria-hidden="true" className="text-[#C8C3B8]">
            ·
          </span>
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="min-h-[40px] px-1 hover:text-[#14532D] underline underline-offset-4 transition-colors cursor-pointer"
          >
            Privacy Policy
          </button>
        </div>
      </div>
    </footer>
  );
}
