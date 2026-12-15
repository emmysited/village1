import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getTodayDateInput, type LcMemberDraft, type LcUpdateRecord } from '../types/register';

interface Lc1UpdatesViewProps {
  onBack: () => void;
}

function createInitialRows(count = 3): LcMemberDraft[] {
  return Array.from({ length: count }, (_, idx) => ({
    member_no: idx + 1,
    member_name: '',
    sex: '',
  }));
}

export function Lc1UpdatesView({ onBack }: Lc1UpdatesViewProps) {
  const [updateDate, setUpdateDate] = useState<string>(getTodayDateInput());
  const [rows, setRows] = useState<LcMemberDraft[]>(() => createInitialRows(3));
  const [remarks, setRemarks] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [recentUpdates, setRecentUpdates] = useState<LcUpdateRecord[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [recentError, setRecentError] = useState<string | null>(null);

  async function loadRecentUpdates() {
    setLoadingRecent(true);
    setRecentError(null);
    try {
      const { data, error } = await supabase
        .from('lc_updates')
        .select('*')
        .order('update_date', { ascending: false })
        .order('member_no', { ascending: true })
        .limit(45);

      if (error) {
        throw new Error(error.message);
      }

      setRecentUpdates((data as LcUpdateRecord[]) || []);
    } catch (err) {
      setRecentError(
        err instanceof Error ? err.message : 'Could not load recent LC1 updates.'
      );
    } finally {
      setLoadingRecent(false);
    }
  }

  useEffect(() => {
    loadRecentUpdates();
  }, []);

  function updateRow(index: number, patch: Partial<LcMemberDraft>) {
    setRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
    if (savedNotice) setSavedNotice(false);
  }

  function handleAddRow() {
    setRows((prev) => {
      if (prev.length >= 9) return prev;
      return [
        ...prev,
        {
          member_no: prev.length + 1,
          member_name: '',
          sex: '',
        },
      ];
    });
  }

  function handleShowAllNine() {
    setRows((prev) => {
      if (prev.length >= 9) return prev;
      const additions: LcMemberDraft[] = [];
      for (let i = prev.length + 1; i <= 9; i++) {
        additions.push({ member_no: i, member_name: '', sex: '' });
      }
      return [...prev, ...additions];
    });
  }

  function handleRemoveRow(index: number) {
    setRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev
        .filter((_, idx) => idx !== index)
        .map((row, idx) => ({ ...row, member_no: idx + 1 }));
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSavedNotice(false);

    if (!updateDate) {
      setErrorMessage('Please choose an update date.');
      return;
    }

    const filledRows = rows.filter((row) => row.member_name.trim().length > 0);
    if (filledRows.length === 0) {
      setErrorMessage('Please enter at least one household member name before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload = filledRows.map((row) => ({
        update_date: updateDate,
        member_no: row.member_no,
        member_name: row.member_name.trim(),
        sex: row.sex.trim() || null,
        remarks: remarks.trim() || null,
      }));

      const { error } = await supabase.from('lc_updates').insert(payload);
      if (error) {
        throw new Error(error.message);
      }

      setSavedNotice(true);
      setRows(createInitialRows(3));
      setRemarks('');
      await loadRecentUpdates();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save LC1 update. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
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
          LC1 Updates
        </h1>
        <p className="text-sm text-[#55605B] mt-1">
          Record up to 9 household members for this update and add remarks.
        </p>
      </div>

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

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="max-w-xs">
            <label htmlFor="update_date" className="block text-sm font-semibold text-[#18201D] mb-1.5">
              Update Date
            </label>
            <input
              id="update_date"
              type="date"
              required
              value={updateDate}
              onChange={(e) => {
                setUpdateDate(e.target.value);
                if (savedNotice) setSavedNotice(false);
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base font-mono focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
            />
          </div>

          <div className="border-t border-[#EFECE4] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-[#18201D]">
                Household Members (1 to 9)
              </h2>
              <span className="text-xs font-mono font-semibold text-[#55605B]">
                {rows.length} / 9 rows shown
              </span>
            </div>

            <div className="space-y-3">
              {rows.map((row, index) => (
                <div
                  key={row.member_no}
                  className="p-3.5 sm:p-4 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                  <div className="sm:col-span-2 flex items-center justify-between sm:justify-start gap-2">
                    <div>
                      <span className="block text-xs font-semibold text-[#55605B] mb-1">
                        Member No.
                      </span>
                      <div className="min-h-[46px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white flex items-center justify-center font-mono font-bold text-base text-[#14532D]">
                        {row.member_no}
                      </div>
                    </div>

                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(index)}
                        aria-label={`Remove member row ${row.member_no}`}
                        className="sm:hidden min-h-[44px] min-w-[44px] mt-5 flex items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="sm:col-span-6">
                    <label
                      htmlFor={`member_name_${row.member_no}`}
                      className="block text-xs font-semibold text-[#55605B] mb-1"
                    >
                      Member Name
                    </label>
                    <input
                      id={`member_name_${row.member_no}`}
                      type="text"
                      value={row.member_name}
                      onChange={(e) => updateRow(index, { member_name: e.target.value })}
                      placeholder={`Enter member ${row.member_no} full name`}
                      className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor={`member_sex_${row.member_no}`}
                      className="block text-xs font-semibold text-[#55605B] mb-1"
                    >
                      Sex
                    </label>
                    <select
                      id={`member_sex_${row.member_no}`}
                      value={row.sex}
                      onChange={(e) => updateRow(index, { sex: e.target.value })}
                      className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                    >
                      <option value="">Select</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>

                  <div className="hidden sm:flex sm:col-span-1 justify-end">
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(index)}
                        aria-label={`Remove member row ${row.member_no}`}
                        className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {rows.length < 9 && (
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Member Row</span>
                </button>

                <button
                  type="button"
                  onClick={handleShowAllNine}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#D4D0C5] bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#55605B] font-semibold text-sm cursor-pointer"
                >
                  Show All 9 Rows
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-[#EFECE4] pt-5">
            <label htmlFor="lc_remarks" className="block text-sm font-semibold text-[#18201D] mb-1.5">
              Remarks
            </label>
            <textarea
              id="lc_remarks"
              rows={3}
              value={remarks}
              onChange={(e) => {
                setRemarks(e.target.value);
                if (savedNotice) setSavedNotice(false);
              }}
              placeholder="Write remarks for this household update (e.g. new arrival, moved out, visitor)..."
              className="w-full px-3.5 py-3 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
            />
          </div>
        </section>

        <div className="flex flex-col sm:flex-row gap-3">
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
                <span>Save LC1 Update</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[56px] px-6 py-4 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-base cursor-pointer"
          >
            Back
          </button>
        </div>
      </form>

      {/* Recent LC1 Updates List */}
      <section className="bg-white border border-[#E2DFD7] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFECE4] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#18201D]">Recent LC1 Updates</h2>
          <span className="text-xs font-mono text-[#55605B]">{recentUpdates.length} rows</span>
        </div>

        {recentError && (
          <div className="p-4 text-sm text-[#991B1B] bg-[#FEF2F2] border-b border-[#FECACA]">
            {recentError}
          </div>
        )}

        {loadingRecent ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-[#55605B]">
            <Loader2 className="w-5 h-5 animate-spin text-[#14532D]" />
            <span>Loading recent updates...</span>
          </div>
        ) : recentUpdates.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#55605B]">
            No LC1 updates saved yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE4] bg-[#FAF9F6] text-xs font-semibold text-[#55605B]">
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">No.</th>
                  <th className="py-3 px-4">Member Name</th>
                  <th className="py-3 px-4 whitespace-nowrap">Sex</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4] text-sm">
                {recentUpdates.map((entry, idx) => (
                  <tr key={entry.id ?? `${entry.update_date}-${entry.member_no}-${idx}`}>
                    <td className="py-3 px-4 font-mono whitespace-nowrap text-[#18201D]">
                      {entry.update_date}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-[#14532D]">
                      {entry.member_no}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#18201D]">
                      {entry.member_name}
                    </td>
                    <td className="py-3 px-4 text-[#55605B] whitespace-nowrap">
                      {entry.sex || '—'}
                    </td>
                    <td className="py-3 px-4 text-[#55605B]">
                      {entry.remarks || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
