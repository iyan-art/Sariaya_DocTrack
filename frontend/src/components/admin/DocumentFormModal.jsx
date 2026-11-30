import { useState, useEffect } from 'react';
import { fetchDocumentDetail, mediaUrl } from '../../api/axios';
import DocumentStatusBadge from './DocumentStatusBadge';
import OfficialLetterhead from '../OfficialLetterhead';
import { PrinterIcon, CheckCircle2Icon, ArrowRightLeftIcon, StarIcon } from '../Icons';
import FeedbackSummary from '../citizen/FeedbackSummary';

// Same "print just this one element" technique as the other printables.
const PRINT_STYLES = `
  @page { size: A4; margin: 15mm; }
  @media print {
    body * { visibility: hidden; }
    .doc-view-printable, .doc-view-printable * { visibility: visible; }
    .doc-view-printable { position: absolute; top: 0; left: 0; width: 100%; margin: 0; box-shadow: none; border: none; overflow: visible !important; }
    .doc-view-no-print { display: none !important; }
  }
`;

// seed_batch marks test data from the seed_documents command.
const HIDDEN_FORM_KEYS = new Set(['date', 'seed_batch']);

function humanizeKey(key) {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Read-only "official record" viewer — opened by clicking a row in the main
 * document table. Shows the letterhead/applicant details like
 * PrintableDocumentForm, but the routing section here is the REAL office
 * routing & handler history (DocumentLog entries: who actually acted, their
 * Unique User ID, time spent per office, notes) rather than a blank
 * checklist to fill out by hand. Staff can jump to the interactive
 * status-transition modal via onManage without leaving this view first.
 *
 * Also reused as-is for the citizen "My Documents" history page: pass
 * fetchDetail={fetchMyDocumentDetail} (own-documents-only endpoint) and omit
 * onManage, so citizens get the identical print/download record with no
 * edit access — editing stays staff-only via DocumentDetailModal.
 */
export default function DocumentFormModal({ documentId, onClose, onManage, onReturnForCorrection, onGiveFeedback, fetchDetail = fetchDocumentDetail }) {
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetchDetail(documentId)
      .then((res) => setDoc(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [documentId, fetchDetail]);

  const qrSrc = mediaUrl(doc?.qr_code);

  const scopeLabel = doc?.document_type_scope === 'internal' ? 'INTERNAL' : 'EXTERNAL';
  const formEntries = Object.entries(doc?.form_data || {}).filter(
    ([key, value]) => !HIDDEN_FORM_KEYS.has(key) && value
  );

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 overlay-fade-in">
      <style>{PRINT_STYLES}</style>

      {/* max-h + flex-col caps the modal's total height and puts scrolling
          on the body only — the header stays put, and staff never has to
          zoom the browser out to reach the header/actions on a normal
          laptop screen no matter how long the routing history gets. */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] modal-pop-in flex flex-col overflow-hidden">
        <div className="doc-view-no-print flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Official Document Record</h2>
          <button onClick={onClose} className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 text-xl">×</button>
        </div>

        {loading || !doc ? (
          <p className="text-slate-400 dark:text-slate-500 text-center py-16">Loading…</p>
        ) : (
          <>
            {/* bg-white here is deliberate and NOT theme-dependent: this
                region (doc-view-printable) renders the official letterhead
                record exactly as it will print, and should always look like
                a sheet of paper regardless of the app's dark/light mode. */}
            <div className="doc-view-printable bg-white flex-1 overflow-y-auto min-h-0 p-6 sm:p-8">
              <OfficialLetterhead />

              <div className="flex items-start justify-between mt-6 gap-4">
                <div className="min-w-0">
                  <h1 className="text-xl font-black text-slate-900 uppercase tracking-wide break-words">
                    Official Document Request Form
                  </h1>
                  <p className="font-mono font-bold text-blue-700 mt-1 break-all">{doc.tracking_number}</p>
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <span className="inline-block text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-slate-800 text-white">
                      {scopeLabel}
                    </span>
                    <DocumentStatusBadge doc={doc} />
                  </div>
                </div>
                {qrSrc && (
                  <img src={qrSrc} alt="QR Code" className="w-24 h-24 bg-white p-1 border border-slate-200 rounded-lg shrink-0" />
                )}
              </div>

              {/* Desktop: request details (8 of 12 columns) beside the
                  quick-glance summary (4 of 12), then the routing history
                  across the full 12 so its edges line up with both cards
                  above. One column on narrower screens and in print. The
                  summary is screen-only (doc-view-no-print) — everything it
                  restates is already in the printable record. */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 min-w-0">
                {/* Applicant / request details */}
                <div className="lg:col-span-8 bg-slate-50 border border-slate-100 rounded-xl p-4 sm:p-5 min-w-0">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">
                    Request Details
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <tbody>
                        <tr className="border-b border-slate-200/70">
                          <td className="py-1.5 pr-4 text-slate-500 w-1/3 align-top">Document Type</td>
                          <td className="py-1.5 font-semibold text-slate-900 break-words">{doc.document_type_name}</td>
                        </tr>
                        <tr className="border-b border-slate-200/70">
                          <td className="py-1.5 pr-4 text-slate-500 align-top">Date Submitted</td>
                          <td className="py-1.5 font-semibold text-slate-900">
                            {new Date(doc.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                          </td>
                        </tr>
                        <tr className="border-b border-slate-200/70">
                          <td className="py-1.5 pr-4 text-slate-500 align-top">Requested By</td>
                          <td className="py-1.5 font-semibold text-slate-900 break-words">{doc.requested_by_name}</td>
                        </tr>
                        {!doc.requested_by && doc.guest_email && (
                          <tr className="border-b border-slate-200/70">
                            <td className="py-1.5 pr-4 text-slate-500 align-top">Contact Email</td>
                            <td className="py-1.5 font-semibold text-slate-900 break-all">{doc.guest_email}</td>
                          </tr>
                        )}
                        {formEntries.map(([key, value]) => (
                          <tr key={key} className="border-b border-slate-200/70">
                            <td className="py-1.5 pr-4 text-slate-500 align-top">{humanizeKey(key)}</td>
                            <td className="py-1.5 font-semibold text-slate-900 break-words">{String(value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Quick-glance summary — screen only, everything here is
                    already in the printable record to the left. */}
                <div className="lg:col-span-4 doc-view-no-print space-y-4 min-w-0">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">
                      At a Glance
                    </p>
                    <dl className="space-y-2.5 text-sm">
                      <div>
                        <dt className="text-[10px] font-bold text-slate-400 uppercase">Tracking Number</dt>
                        <dd className="font-mono font-bold text-blue-700 break-all">{doc.tracking_number}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold text-slate-400 uppercase">Document Type</dt>
                        <dd className="font-semibold text-slate-900 break-words">{doc.document_type_name}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold text-slate-400 uppercase">Status</dt>
                        <dd><DocumentStatusBadge doc={doc} /></dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold text-slate-400 uppercase">Requested By</dt>
                        <dd className="font-semibold text-slate-900 break-words">{doc.requested_by_name}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold text-slate-400 uppercase">Current Office</dt>
                        <dd className="font-semibold text-slate-900 break-words">{doc.current_office}</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {/* Complete office routing & handler history — the real audit trail.
                    Spans the full row, edge to edge with the cards above it.
                    Internally scrollable once it's long, rather than pushing
                    everything below it further down the page. */}
                <div className="lg:col-span-12 bg-slate-50 border border-slate-100 rounded-xl p-4 sm:p-5 min-w-0">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">
                    Office Routing &amp; Handler History
                  </p>
                  {doc.logs.length === 0 ? (
                    <p className="text-sm text-slate-400">No activity recorded yet.</p>
                  ) : (
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="print-expand max-h-72 overflow-y-auto overflow-x-auto">
                        <table className="history-table w-full text-sm">
                          <thead className="bg-slate-100 sticky top-0">
                            <tr>
                              <th className="text-left px-3 py-2 text-[10px] font-black text-slate-400 uppercase whitespace-nowrap">Action</th>
                              <th className="text-left px-3 py-2 text-[10px] font-black text-slate-400 uppercase whitespace-nowrap">Office</th>
                              <th className="text-left px-3 py-2 text-[10px] font-black text-slate-400 uppercase whitespace-nowrap">Handled By</th>
                              <th className="text-left px-3 py-2 text-[10px] font-black text-slate-400 uppercase whitespace-nowrap">Duration</th>
                              <th className="text-left px-3 py-2 text-[10px] font-black text-slate-400 uppercase whitespace-nowrap">Timestamp</th>
                              <th className="text-left px-3 py-2 text-[10px] font-black text-slate-400 uppercase">Notes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {doc.logs.map((log) => (
                              <tr key={log.id} className="border-t border-slate-100 align-top bg-white">
                                <td className="px-3 py-2 font-bold text-slate-700 capitalize whitespace-nowrap">{log.action.replace(/_/g, ' ')}</td>
                                <td className="px-3 py-2 text-slate-800 break-words">{log.office?.name || '—'}</td>
                                <td className="px-3 py-2">
                                  {log.acted_by ? (
                                    <div>
                                      <p className="font-semibold text-slate-800 break-words">{log.acted_by.full_name}</p>
                                      <p className="font-mono text-[10px] font-bold text-blue-600">
                                        {log.acted_by.employee_id || '—'}
                                      </p>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400">System</span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{log.duration_display || '—'}</td>
                                <td className="px-3 py-2 text-slate-500 text-xs whitespace-nowrap">{new Date(log.timestamp).toLocaleString()}</td>
                                <td className="px-3 py-2 text-slate-600 text-xs break-words min-w-[12rem]">
                                  {log.notes || '—'}
                                  {log.qr_verified && (
                                    <span className="ml-1.5 inline-flex items-center gap-1 text-[9px] font-black uppercase text-green-700 whitespace-nowrap">
                                      <CheckCircle2Icon className="w-3 h-3" /> QR Verified
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <p className="text-[10px] text-slate-400 mt-8 text-center">
                Generated by the Sariaya Document Tracking System. Track this request anytime at /track/{doc.tracking_number}
              </p>
            </div>

            <div className="doc-view-no-print flex flex-wrap gap-3 px-6 py-4 border-t border-slate-100 dark:border-slate-800 shrink-0">
              {onManage && (
                <button
                  onClick={onManage}
                  className="flex-1 min-w-[10rem] bg-slate-900 dark:bg-slate-700 hover:bg-black dark:hover:bg-slate-600 text-white font-bold py-2.5 rounded-xl transition-colors"
                >
                  Manage / Update Status
                </button>
              )}
              {/* Citizen view only: rate a released document once; afterwards its feedback shows. */}
              {onGiveFeedback && doc.status === 'released' && (doc.my_feedback ? (
                <div className="w-full"><FeedbackSummary feedback={doc.my_feedback} /></div>
              ) : (
                <button
                  onClick={() => onGiveFeedback(doc)}
                  className="flex-1 min-w-[10rem] flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold py-2.5 rounded-xl transition-colors"
                >
                  <StarIcon className="w-4 h-4" filled /> Give Feedback
                </button>
              ))}
              {/* Citizen view only: send a released document back to fix a mistake. */}
              {onReturnForCorrection && doc.status === 'released' && (
                <button
                  onClick={() => onReturnForCorrection(doc)}
                  className="flex-1 min-w-[10rem] flex items-center justify-center gap-2 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 text-red-700 dark:text-red-400 font-bold py-2.5 rounded-xl transition-colors"
                >
                  <ArrowRightLeftIcon className="w-4 h-4" /> Return for Correction
                </button>
              )}
              <button
                onClick={() => window.print()}
                className="flex-1 min-w-[10rem] flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl transition-colors"
              >
                <PrinterIcon className="w-4 h-4" /> Print
              </button>
              <button
                onClick={onClose}
                className="flex-1 min-w-[10rem] py-2.5 rounded-xl text-sm font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
