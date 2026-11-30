import { CheckCircle2Icon, Clock4Icon, MapPinIcon } from './Icons';

/**
 * Office Routing & Handler History as a vertical stepper, one node per
 * office in the document's workflow (Workflow Builder order), in the same
 * dot-and-line style as the public tracking page:
 *   - done steps: solid green check, solid line, every action taken there
 *     (who, when, notes) and the time the office kept the document;
 *   - the current step: a pulsing blue node with the live status, handler
 *     and time so far against that step's SLA (red when over it);
 *   - upcoming steps: gray outline nodes on a dashed line.
 * A last node shows the end of the request: ready for pickup, released to
 * the citizen, or transaction completed.
 *
 * Built only from real records (document.logs, its workflow steps and its
 * status): nothing is shown as done unless a log says it happened.
 */

const ACTION_TEXT = {
  created: () => 'Request created',
  released: (step, steps) => `Sent to ${steps[step + 1]?.name || 'the next office'}`,
  received: () => 'Received',
  returned: () => 'Received (final step)',
  completed: () => 'Completed — ready for pickup',
  released_to_citizen: () => 'Released to the citizen',
  released_to_origin: () => 'Transaction completed',
  return_initiated: () => 'Returned for revision',
  return_received: () => 'Return received',
  citizen_return_initiated: () => 'Returned by the citizen for correction',
  corrected: () => 'Corrected — ready again',
};

function formatWhen(value) {
  const d = new Date(value);
  const date = d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' });
  return `${date} - ${time}`;
}

/** The workflow's offices, in order, with their details and SLA. */
function workflowSteps(doc) {
  const byStep = [...(doc.document_type_steps || [])].sort((a, b) => a.step_number - b.step_number);
  return (doc.route || []).map((code, i) => {
    const step = byStep[i];
    const office = step?.office;
    return {
      code,
      name: office?.name || code,
      where: [...new Set([office?.floor, office?.location].filter(Boolean))].join(' · '),
      slaHours: step?.max_hours_allowed,
      task: step?.action_required,
    };
  });
}

/**
 * Puts each log under the workflow step it happened at, walking the logs in
 * order: a receipt moves on to the next step, a return's receipt back to
 * the office it was returned to. The time an office kept the document is
 * credited on the log that ended its stay (`duration_office`).
 */
function groupLogs(doc, steps) {
  const events = steps.map(() => []);
  const spent = steps.map(() => null);
  let position = 0;
  for (const log of doc.logs || []) {
    const before = position;
    if (log.action === 'received' || log.action === 'returned') {
      position = Math.min(position + 1, steps.length - 1);
    } else if (log.action === 'return_received') {
      for (let i = position - 1; i >= 0; i -= 1) {
        if (steps[i].code === log.office?.code) { position = i; break; }
      }
    }
    if (log.duration_display) {
      // A receipt ends the SENDING office's stay; Complete ends this office's.
      spent[log.action === 'completed' ? position : before] = log.duration_display;
    }
    events[position].push(log);
  }
  return { events, spent };
}

/** done | current | upcoming for each step, plus the final node's state. */
function stepStates(doc, steps) {
  const done = ['completed', 'released'].includes(doc.status);
  let current = doc.route_position;
  if (doc.status === 'in_transit' && !doc.is_returning) current = doc.route_position + 1;
  if (doc.status === 'in_transit' && doc.is_returning) {
    // Headed back to an earlier office: that step is current again.
    current = Math.max(doc.route_position - 1, 0);
    for (let i = doc.route_position - 1; i >= 0; i -= 1) {
      if (steps[i].code === doc.return_target_office) { current = i; break; }
    }
  }
  return steps.map((_, i) => (done || i < current ? 'done' : i === current ? 'current' : 'upcoming'));
}

function Node({ state, late }) {
  if (state === 'done') {
    return (
      <span className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-green-600 text-white ring-4 ring-white dark:ring-slate-900">
        <CheckCircle2Icon className="h-4 w-4" />
      </span>
    );
  }
  if (state === 'current') {
    const color = late ? 'bg-red-500' : 'bg-blue-600';
    return (
      <span className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white dark:bg-slate-900 ring-4 ring-white dark:ring-slate-900">
        <span className={`absolute inline-flex h-full w-full rounded-full ${color} opacity-40 animate-ping`} />
        <span className={`relative inline-flex h-4 w-4 rounded-full ${color}`} />
      </span>
    );
  }
  return (
    <span className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white dark:bg-slate-900 ring-4 ring-white dark:ring-slate-900">
      <span className="h-4 w-4 rounded-full border-2 border-slate-300 dark:border-slate-600" />
    </span>
  );
}

function Line({ solid }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute left-[13px] top-7 -bottom-2 w-0 border-l-2 ${solid ? 'border-green-500' : 'border-dashed border-slate-300 dark:border-slate-600'}`}
    />
  );
}

function EventRow({ log, step, steps }) {
  const text = (ACTION_TEXT[log.action] || (() => log.action_label || log.action.replace(/_/g, ' ')))(step, steps);
  const who = log.acted_by;
  return (
    <li className="rounded-lg bg-white dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 px-3 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{text}</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatWhen(log.timestamp)}</p>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">
        {who ? (
          <>
            {who.full_name}
            {who.position && <span className="text-slate-400 dark:text-slate-500"> · {who.position}</span>}
            {who.employee_id && <span className="font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400"> · {who.employee_id}</span>}
          </>
        ) : 'System'}
        {log.qr_verified && (
          <span className="ml-1.5 inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-green-700 dark:text-green-400 whitespace-nowrap">
            <CheckCircle2Icon className="w-3 h-3" /> QR verified
          </span>
        )}
      </p>
      {log.notes && (
        <details className="mt-1 group">
          <summary className="cursor-pointer text-[11px] font-semibold text-slate-500 dark:text-slate-400 select-none">Remarks</summary>
          <blockquote className="mt-1 border-l-2 border-slate-200 dark:border-slate-600 pl-2 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line break-words">
            {log.notes}
          </blockquote>
        </details>
      )}
    </li>
  );
}

export default function DocumentShopeeTimeline({ doc }) {
  const steps = workflowSteps(doc);
  if (steps.length === 0) {
    return <p className="text-sm text-slate-400 dark:text-slate-500">No workflow configured for this document type.</p>;
  }
  const { events, spent } = groupLogs(doc, steps);
  const states = stepStates(doc, steps);
  const late = (doc.step_statuses || [])[doc.route_position] === 'delayed';
  const internal = doc.document_type_scope === 'internal';
  const finalState = doc.status === 'released' ? 'done' : doc.status === 'completed' ? 'current' : 'upcoming';
  const finalLabel = doc.status === 'released'
    ? (internal ? 'Transaction completed' : 'Released to the citizen')
    : doc.status === 'completed' ? 'Ready for pickup' : (internal ? 'Transaction completed' : 'Ready for pickup');

  return (
    <ol className="relative">
      {steps.map((step, i) => {
        const state = states[i];
        const isCurrent = state === 'current';
        return (
          <li key={`${step.code}-${i}`} className="relative flex gap-3 pb-5">
            <Line solid={state === 'done'} />
            <Node state={state} late={isCurrent && late} />
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <p className={`font-bold break-words ${state === 'upcoming' ? 'text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'}`}>
                  {step.name}
                </p>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">Step {i + 1}</span>
              </div>
              {(step.where || step.task) && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-start gap-1 break-words">
                  {step.where && <><MapPinIcon className="w-3 h-3 mt-0.5 shrink-0" />{step.where}</>}
                  {step.where && step.task && <span> · </span>}
                  {step.task}
                </p>
              )}

              {isCurrent && (
                <div className={`mt-2 rounded-lg px-3 py-2 text-xs ${late ? 'bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-300' : 'bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300'}`}>
                  <p className="font-bold text-sm">{doc.status_label}</p>
                  {doc.current_handler?.full_name && doc.status !== 'in_transit' && (
                    <p className="mt-0.5">Handled by {doc.current_handler.full_name}{doc.current_handler.position ? ` · ${doc.current_handler.position}` : ''}</p>
                  )}
                  {doc.dwell_display && (
                    <p className="mt-0.5 flex items-center gap-1">
                      <Clock4Icon className="w-3 h-3" /> {doc.dwell_display} so far
                      {step.slaHours ? ` of a ${step.slaHours}-hour time limit (SLA)` : ''}{late ? ' — overdue' : ''}
                    </p>
                  )}
                </div>
              )}

              {state === 'done' && spent[i] && (
                <p className="mt-1 text-xs font-semibold text-green-700 dark:text-green-400 flex items-center gap-1">
                  <Clock4Icon className="w-3 h-3" /> Time spent here: {spent[i]}
                  {step.slaHours ? <span className="font-normal text-slate-500 dark:text-slate-400"> (SLA {step.slaHours} hrs)</span> : null}
                </p>
              )}

              {events[i].length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {events[i].map((log) => <EventRow key={log.id} log={log} step={i} steps={steps} />)}
                </ul>
              )}
            </div>
          </li>
        );
      })}

      <li className="relative flex gap-3">
        <Node state={finalState} late={false} />
        <div className="min-w-0 flex-1 pt-0.5">
          <p className={`font-bold ${finalState === 'upcoming' ? 'text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'}`}>{finalLabel}</p>
          {finalState === 'current' && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Waiting for pickup at {doc.current_office}.</p>
          )}
        </div>
      </li>
    </ol>
  );
}
