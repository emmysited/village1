import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getSaveErrorMessage } from '../lib/subscription';
import {
  getTodayDateInput,
  type LcMemberDraft,
  type LcUpdateRecord,
} from '../types/register';

interface ResidentLcUpdatesSectionProps {
  residentId: string | number;
  isReadOnly?: boolean;
  onSubscriptionExpired?: () => void;
}

function createInitialRows(count = 3): LcMemberDraft[] {
  return Array.from({ length: count }, (_, idx) => ({
    member_no: idx + 1,
    member_name: '',
    sex: '',
  }));
}

interface UpdateGroup {
  key: string;
  update_date: string;
  remarks: string | null;
  members: LcUpdateRecord[];
}

export function ResidentLcUpdatesSection({
  residentId,
  isReadOnly = false,
  onSubscriptionExpired,
}: ResidentLcUpdatesSectionProps) {
  const [updates, setUpdates] = useState<LcUpdateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [updateDate, setUpdateDate] = useState<string>(getTodayDateInput());
  const [rows, setRows] = useState<LcMemberDraft[]>(() => createInitialRows(3));
  const [remarks, setRemarks] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadResidentUpdates = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('lc_updates')
        .select('*')
        .eq('resident_id', residentId)
        .order('update_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('member_no', { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      setUpdates((data as LcUpdateRecord[]) || []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Could not load LC updates for this resident.'
      );
    } finally {
      setLoading(false);
    }
  }, [residentId]);

  useEffect(() => {
    loadResidentUpdates();
    setShowForm(false);
    setSavedNotice(false);
    setFormError(null);
  }, [loadResidentUpdates]);

  const groupedUpdates = useMemo<UpdateGroup[]>(() => {
    const groups: UpdateGroup[] = [];
    const map = new Map<string, UpdateGroup>();

    for (const item of updates) {
      const dateKey = item.update_date || 'Unknown Date';
      const remarksKey = item.remarks ?? '';
      const key = `${dateKey}__${remarksKey}`;

      let group = map.get(key);
      if (!group) {
        group = {
          key,
          update_date: dateKey,
          remarks: item.remarks,
          members: [],
        };
        map.set(key, group);
        groups.push(group);
      }
      group.members.push(item);
    }

    for (const group of groups) {
      group.members.sort((a, b) => (a.member_no ?? 0) - (b.member_no ?? 0));
    }

    return groups;
  }, [updates]);

  function updateRow(index: number, patch: Partial<LcMemberDraft>) {
    setRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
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

  function handleOpenForm() {
    setUpdateDate(getTodayDateInput());
    setRows(createInitialRows(3));
    setRemarks('');
    setFormError(null);
    setSavedNotice(false);
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSavedNotice(false);

    if (!updateDate) {
      setFormError('Please choose an update date.');
      return;
    }

    const filledRows = rows.filter((row) => row.member_name.trim().length > 0);
    if (filledRows.length === 0 && !remarks.trim()) {
      setFormError('Please enter at least one household member name or remarks before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload =
        filledRows.length > 0
          ? filledRows.map((row) => ({
              resident_id: residentId,
              update_date: updateDate,
              member_no: row.member_no,
              member_name: row.member_name.trim(),
              sex: row.sex.trim() || null,
              remarks: remarks.trim() || null,
            }))
          : [
              {
                resident_id: residentId,
                update_date: updateDate,
                member_no: 1,
                member_name: '—',
                sex: null,
                remarks: remarks.trim(),
              },
            ];

      const { error } = await supabase.from('lc_updates').insert(payload);
      if (error) {
        const { message, isSubscriptionError } = getSaveErrorMessage(
          error,
          'Could not save LC update. Please try again.'
        );
        if (isSubscriptionError) {
          onSubscriptionExpired?.();
        }
        setFormError(message);
        return;
      }

      setSavedNotice(true);
      setShowForm(false);
      setRows(createInitialRows(3));
      setRemarks('');
      await loadResidentUpdates();
    } catch (err) {
      const { message, isSubscriptionError } = getSaveErrorMessage(
        err,
        'Could not save LC update. Please try again.'
      );
      if (isSubscriptionError) {
        onSubscriptionExpired?.();
      }
      setFormError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-white border border-[#E2DFD7] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFECE4]">
        <div className="flex items-center gap-2.5">
          <ClipboardList className="w-5 h-5 text-[#14532D]" />
          <div>
            <h2 className="text-lg font-bold text-[#18201D]">
              LC Updates / Remarks
            </h2>
            <p className="text-xs text-[#55605B]">
              Household member updates and remarks for this resident.
            </p>
          </div>
        </div>

        {!isReadOnly && (
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                setShowForm(false);
                setFormError(null);
              } else {
                handleOpenForm();
              }
            }}
            className={`min-h-[46px] px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors ${
              showForm
                ? 'border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D]'
                : 'bg-[#14532D] hover:bg-[#166534] text-white'
            }`}
          >
            {showForm ? (
              <>
                <X className="w-4 h-4" />
                <span>Close Form</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Add update</span>
              </>
            )}
          </button>
        )}
      </div>

      {savedNotice && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3.5 text-[#065F46] font-semibold text-base"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>Saved</span>
        </div>
      )}

      {showForm && !isReadOnly && (
        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-5 rounded-2xl border border-[#DCE3DB] bg-[#FAF9F6] space-y-5"
        >
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 text-sm text-[#991B1B]"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="max-w-xs">
            <label
              htmlFor="resident_update_date"
              className="block text-sm font-semibold text-[#18201D] mb-1.5"
            >
              Update Date
            </label>
            <input
              id="resident_update_date"
              type="date"
              required
              value={updateDate}
              onChange={(e) => setUpdateDate(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base font-mono focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#18201D]">
                Household Members (1 to 9)
              </h3>
              <span className="text-xs font-mono font-semibold text-[#55605B]">
                {rows.length} / 9 rows
              </span>
            </div>

            {rows.map((row, index) => (
              <div
                key={row.member_no}
                className="p-3 rounded-xl border border-[#E2DFD7] bg-white grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
              >
                <div className="sm:col-span-2 flex items-center justify-between sm:justify-start gap-2">
                  <div>
                    <span className="block text-xs font-semibold text-[#55605B] mb-1">
                      Member No.
                    </span>
                    <div className="min-h-[44px] px-3 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] flex items-center justify-center font-mono font-bold text-sm text-[#14532D]">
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
                    htmlFor={`res_member_name_${row.member_no}`}
                    className="block text-xs font-semibold text-[#55605B] mb-1"
                  >
                    Member Name
                  </label>
                  <input
                    id={`res_member_name_${row.member_no}`}
                    type="text"
                    value={row.member_name}
                    onChange={(e) => updateRow(index, { member_name: e.target.value })}
                    placeholder={`Enter member ${row.member_no} name`}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor={`res_member_sex_${row.member_no}`}
                    className="block text-xs font-semibold text-[#55605B] mb-1"
                  >
                    Sex
                  </label>
                  <select
                    id={`res_member_sex_${row.member_no}`}
                    value={row.sex}
                    onChange={(e) => updateRow(index, { sex: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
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
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {rows.length < 9 && (
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Member Row</span>
                </button>
                <button
                  type="button"
                  onClick={handleShowAllNine}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#55605B] font-semibold text-sm cursor-pointer"
                >
                  Show All 9 Rows
                </button>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="resident_lc_remarks"
              className="block text-sm font-semibold text-[#18201D] mb-1.5"
            >
              Remarks
            </label>
            <textarea
              id="resident_lc_remarks"
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Write remarks for this update (e.g. new arrival, moved out, visitor)..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-[#18201D] text-base placeholder:text-[#8A948F] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[50px] px-6 py-3 rounded-xl bg-[#14532D] hover:bg-[#166534] disabled:opacity-60 text-white font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  <span>Save Update</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setFormError(null);
              }}
              className="min-h-[50px] px-6 py-3 rounded-xl border border-[#D4D0C5] bg-white hover:bg-[#F3F1EC] text-[#18201D] font-semibold text-base cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* List of Earlier Updates */}
      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 text-sm text-[#991B1B]"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{loadError}</span>
        </div>
      )}

      {loading ? (
        <div className="py-6 flex items-center justify-center gap-2 text-sm text-[#55605B]">
          <Loader2 className="w-5 h-5 animate-spin text-[#14532D]" />
          <span>Loading updates...</span>
        </div>
      ) : groupedUpdates.length === 0 ? (
        <div className="py-6 text-center text-sm text-[#55605B]">
          {isReadOnly
            ? 'No updates recorded for this resident yet.'
            : 'No updates recorded for this resident yet. Tap "Add update" to record one.'}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedUpdates.map((group) => (
            <div
              key={group.key}
              className="rounded-xl border border-[#E2DFD7] overflow-hidden"
            >
              <div className="bg-[#FAF9F6] px-4 py-2.5 border-b border-[#EFECE4] flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-mono font-bold text-[#14532D]">
                  {group.update_date}
                </span>
                <span className="text-xs text-[#55605B]">
                  {group.members.filter((m) => m.member_name && m.member_name !== '—').length}{' '}
                  household member(s)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#EFECE4] text-xs font-semibold text-[#55605B]">
                      <th className="py-2 px-4 w-16">No.</th>
                      <th className="py-2 px-4">Member Name</th>
                      <th className="py-2 px-4 w-28">Sex</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {group.members.map((entry, idx) => (
                      <tr key={entry.id ?? `${group.key}-${entry.member_no}-${idx}`}>
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#14532D]">
                          {entry.member_no}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-[#18201D]">
                          {entry.member_name}
                        </td>
                        <td className="py-2.5 px-4 text-[#55605B]">
                          {entry.sex || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {group.remarks && (
                <div className="px-4 py-3 bg-[#FAF9F6] border-t border-[#EFECE4] text-sm text-[#18201D]">
                  <span className="font-semibold text-[#55605B]">Remarks: </span>
                  <span>{group.remarks}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
