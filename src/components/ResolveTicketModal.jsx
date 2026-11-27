import { useState } from 'react';
import { Camera, CheckCircle2, Loader2, X, AlertCircle } from 'lucide-react';
import { resolveCivicIssue } from '../services/civicStore';

export default function ResolveTicketModal({ issue, onClose, onResolved }) {
  const [afterPhotoFile, setAfterPhotoFile] = useState(null);
  const [afterPreview, setAfterPreview] = useState(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!issue) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setAfterPhotoFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setAfterPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleResolve = async (e) => {
    e.preventDefault();
    if (!afterPhotoFile) {
      setError("An 'After' verification photo is mandatory to close this municipal ticket.");
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await resolveCivicIssue({
        issueId: issue.id,
        docId: issue.docId,
        afterPhotoFile,
        resolutionNote: resolutionNote.trim(),
      });
      if (onResolved) onResolved(issue.id);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to resolve ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-emerald-400">{issue.id}</p>
            <h3 className="font-display font-bold text-base">Resolve Municipal Ticket</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleResolve} className="p-5 space-y-4">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-1">
            <p className="text-xs font-bold text-slate-900 dark:text-white">{issue.englishSummary}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {issue.ward} · {issue.city} · Geohash #{issue.geohash?.slice(0, 7)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Before Photo
              </span>
              {issue.photoUrl ? (
                <img
                  src={issue.photoUrl}
                  alt="Before resolution"
                  className="w-full h-32 object-cover rounded-2xl border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-full h-32 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs text-slate-400">
                  No before photo
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                After Photo (Required) *
              </span>
              <label className="flex flex-col items-center justify-center w-full h-32 rounded-2xl border-2 border-dashed border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/70 cursor-pointer overflow-hidden transition-colors">
                {afterPreview ? (
                  <img
                    src={afterPreview}
                    alt="After resolution preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center px-2 space-y-1">
                    <Camera className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto" />
                    <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                      Upload After Photo
                    </p>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                      Required for closure
                    </p>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Officer Verification Remarks
            </label>
            <textarea
              rows={2}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="e.g., Drain desilted by Ward 63 crew, water flow restored."
              className="w-full text-xs sm:text-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !afterPhotoFile}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-emerald-500/20 cursor-pointer transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Uploading & Closing...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm Resolution
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
