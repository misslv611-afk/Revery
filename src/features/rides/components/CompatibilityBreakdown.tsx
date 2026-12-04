import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { CompatibilityResult } from '../types';

interface CompatibilityBreakdownProps {
  compatibility: CompatibilityResult;
}

export function CompatibilityBreakdown({ compatibility }: CompatibilityBreakdownProps) {
  return (
    <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/75 p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-white">
          Compatibility Breakdown ({compatibility.totalScore}/100)
        </span>
        <span className="text-[11px] text-emerald-300">{compatibility.summary}</span>
      </div>

      <div className="space-y-2">
        {compatibility.factors.map((factor) => (
          <div key={factor.key}>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-200">
                {factor.label}{' '}
                <span className="text-slate-500">({factor.weight}% weight)</span>
              </span>
              <span className="font-mono text-emerald-300">
                {factor.score}/100 (+{factor.weightedContribution})
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full ${
                  factor.score >= 75
                    ? 'bg-emerald-400'
                    : factor.score >= 45
                      ? 'bg-teal-400'
                      : 'bg-amber-400'
                }`}
                style={{ width: `${factor.score}%` }}
              />
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">{factor.detail}</p>
          </div>
        ))}
      </div>

      {compatibility.warnings.length > 0 && (
        <div className="mt-3 space-y-1 rounded-lg border border-amber-500/25 bg-amber-500/10 p-2.5">
          {compatibility.warnings.map((warning) => (
            <div key={warning} className="flex items-start gap-1.5 text-[11px] text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      )}

      {compatibility.warnings.length === 0 && (
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          All geographic, timing, and seat criteria verified.
        </div>
      )}
    </div>
  );
}
