import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchMyDocuments, fetchMyDocumentDetail, deleteMyDocument, expediteDocument } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../utils/apiError';
import { canDeleteDocument } from '../../utils/documentPermissions';
import DocumentStatusBadge from '../../components/admin/DocumentStatusBadge';
import StepStatusPill from '../../components/admin/StepStatusPill';
import StatusLegend from '../../components/admin/StatusLegend';
import NearDueWarningBadge from '../../components/admin/NearDueWarningBadge';
import DocumentFormModal from '../../components/admin/DocumentFormModal';
import ReturnDocumentModal from '../../components/citizen/ReturnDocumentModal';
import DocumentEvaluationModal from '../../components/citizen/DocumentEvaluationModal';
import FeedbackSummary from '../../components/citizen/FeedbackSummary';
import ConfirmDeleteModal from '../../components/ConfirmDeleteModal';
import { EyeIcon, FileTextIcon, ArrowRightLeftIcon, TrashIcon, BellIcon, StarIcon } from '../../components/Icons';

// Citizen-facing request history — view/print/download only. No onManage
// prop is passed to DocumentFormModal here, so the "Manage / Update Status"
// action never appears; editing a document's status stays staff-only.
// A released document offers both: Give Feedback (one overall rating per
// request; once given, its stars show instead) and Return for Correction.
export default function History() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState(null);
  const [returningDoc, setReturningDoc] = useState(null);
  const [ratingDoc, setRatingDoc] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [expeditingId, setExpeditingId] = useState(null);

  const loadDocs = () => {
    fetchMyDocuments()
      .then((res) => setDocs(res.data.results || []))
      .catch((err) => {
        showToast(err.response?.data?.detail || 'Failed to load your document requests.', 'error');
      })
      .finally(() => setLoading(false));
  };

  // Throws on refusal so ConfirmDeleteModal can show why and stay open.
  const handleConfirmCancel = async (confirmName) => {
    await deleteMyDocument(cancelTarget.id, confirmName);
    showToast(`${cancelTarget.tracking_number} cancelled.`, 'success');
    setCancelTarget(null);
    loadDocs();
  };

  useEffect(() => { loadDocs(); }, []);

  // Opened from a notification ("?doc=123").
  useEffect(() => {
    const docParam = searchParams.get('doc');
    if (docParam) {
      // Has to react to the URL: a notification can be clicked while this page is already open.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedId(Number(docParam));
      setSearchParams((params) => { params.delete('doc'); return params; }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleExpedite = async (e, doc) => {
    e.stopPropagation();
    setExpeditingId(doc.id);
    try {
      const res = await expediteDocument(doc.id);
      showToast(res.data.detail || 'Follow-up request sent.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to send follow-up request.'), 'error');
    } finally {
      setExpeditingId(null);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">My Document Requests</h1>
      <p className="text-slate-500 dark:text-slate-400 mt-1">View, print, or download the official record of any document you've requested.</p>

      <div className="mt-4">
        <StatusLegend />
      </div>

      <div className="mt-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <p className="text-slate-400 dark:text-slate-500 text-center py-16">Loading…</p>
        ) : docs.length === 0 ? (
          <div className="text-center py-16 px-6">
            <FileTextIcon className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 dark:text-slate-500 font-medium">You haven't requested any documents yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="responsive-table w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="text-left px-5 py-3 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Tracking #</th>
                  <th className="text-left px-5 py-3 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Document Type</th>
                  <th className="text-left px-5 py-3 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Progress</th>
                  <th className="text-left px-5 py-3 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Status</th>
                  <th className="text-left px-5 py-3 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Date Requested</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {docs.map((doc) => (
                  <tr
                    key={doc.id}
                    onClick={() => setSelectedId(doc.id)}
                    className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td data-label="Tracking #" className="px-5 py-3 font-mono font-bold text-blue-700 dark:text-blue-400">{doc.tracking_number}</td>
                    <td data-label="Document Type" className="px-5 py-3 font-semibold text-slate-800 dark:text-slate-200">{doc.document_type_name}</td>
                    <td data-label="Progress" className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <StepStatusPill statuses={doc.step_statuses} />
                        <NearDueWarningBadge statuses={doc.step_statuses} />
                      </div>
                    </td>
                    <td data-label="Status" className="px-5 py-3"><DocumentStatusBadge doc={doc} /></td>
                    <td data-label="Date Requested" className="px-5 py-3 text-slate-500 dark:text-slate-400 text-xs">{new Date(doc.created_at).toLocaleDateString()}</td>
                    <td className="rt-actions px-5 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        {doc.status === 'released' && (doc.my_feedback ? (
                          <FeedbackSummary feedback={doc.my_feedback} compact />
                        ) : (
                          <button
                            onClick={(e) => { e.stopPropagation(); setRatingDoc(doc); }}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 px-3 py-1.5 rounded-lg transition-colors"
                          >
                            <StarIcon className="w-3.5 h-3.5" filled /> Give Feedback
                          </button>
                        ))}
                        {doc.status === 'released' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setReturningDoc(doc); }}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 px-3 py-1.5 rounded-lg transition-colors"
                          >
                            <ArrowRightLeftIcon className="w-3.5 h-3.5" /> Return for Correction
                          </button>
                        )}
                        {doc.step_statuses?.[doc.route_position] === 'delayed' && (
                          <button
                            onClick={(e) => handleExpedite(e, doc)}
                            disabled={expeditingId === doc.id}
                            title="This document is running late — request a follow-up"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 disabled:opacity-60 px-3 py-1.5 rounded-lg transition-colors"
                          >
                            <BellIcon className="w-3.5 h-3.5" /> {expeditingId === doc.id ? 'Sending…' : 'Follow Up'}
                          </button>
                        )}
                        {canDeleteDocument(doc, user) && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setCancelTarget(doc); }}
                            title="Cancel this request"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 px-3 py-1.5 rounded-lg transition-colors"
                          >
                            <TrashIcon className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); setSelectedId(doc.id); }}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/20 px-3 py-1.5 rounded-lg transition-colors"
                        >
                          <EyeIcon className="w-3.5 h-3.5" /> View / Print
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedId && (
        <DocumentFormModal
          documentId={selectedId}
          fetchDetail={fetchMyDocumentDetail}
          onClose={() => setSelectedId(null)}
          onReturnForCorrection={(doc) => { setSelectedId(null); setReturningDoc(doc); }}
          onGiveFeedback={(doc) => { setSelectedId(null); setRatingDoc(doc); }}
        />
      )}
      {ratingDoc && (
        <DocumentEvaluationModal
          subject={ratingDoc.id}
          onClose={() => setRatingDoc(null)}
          onSubmitted={loadDocs}
        />
      )}
      {returningDoc && (
        <ReturnDocumentModal
          document={returningDoc}
          onClose={() => setReturningDoc(null)}
          onReturned={loadDocs}
        />
      )}
      {cancelTarget && (
        <ConfirmDeleteModal
          title="Cancel this request?"
          confirmText={cancelTarget.tracking_number}
          message={<>{cancelTarget.tracking_number} (<strong>{cancelTarget.document_type_name}</strong>) will be permanently cancelled. This cannot be undone.</>}
          confirmLabel="Cancel Request"
          busyLabel="Cancelling…"
          onCancel={() => setCancelTarget(null)}
          onConfirm={handleConfirmCancel}
        />
      )}
    </div>
  );
}
