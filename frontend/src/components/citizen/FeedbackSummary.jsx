import { StarRow } from '../StarRating';

/**
 * Read-only "Feedback Submitted" badge for a released document the citizen
 * already rated: their stars (half stars included) and, in the full view,
 * their comment. `compact` fits a table cell.
 */
export default function FeedbackSummary({ feedback, compact = false }) {
  if (!feedback) return null;
  const { rating, comment } = feedback;

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-bold text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-500/10 px-3 py-1.5 rounded-lg"
        title={comment || undefined}
      >
        Feedback Submitted
        {rating != null && <StarRow value={rating} className="w-3 h-3" />}
      </span>
    );
  }

  return (
    <div className="rounded-xl border border-green-200 dark:border-green-500/30 bg-green-50 dark:bg-green-500/10 px-4 py-3">
      <p className="text-xs font-black uppercase tracking-wider text-green-700 dark:text-green-400">Feedback Submitted</p>
      {rating != null && (
        <div className="mt-1.5 flex items-center gap-2">
          <StarRow value={rating} className="w-5 h-5" />
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{rating} / 5</span>
        </div>
      )}
      {comment && (
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line">{comment}</p>
      )}
    </div>
  );
}
