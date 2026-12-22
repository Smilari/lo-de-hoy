import { ringSegments } from './ring';

export interface DayRingProps {
  readonly done: number;
  readonly total: number;
}

/** Today at a glance. Decorative: the count next to it says the same in words. */
export function DayRing({ done, total }: DayRingProps) {
  return (
    <svg
      class={`day-ring${done >= total ? ' day-ring--full' : ''}`}
      viewBox="0 0 44 44"
      aria-hidden="true"
    >
      <g transform="rotate(-90 22 22)">
        {ringSegments(done, total).map(({ start, length, fill }, i) => (
          <g key={i}>
            <circle
              class="day-ring__track"
              cx="22"
              cy="22"
              r="18"
              pathLength={100}
              stroke-dasharray={`${String(length)} 100`}
              stroke-dashoffset={-start}
            />
            <circle
              class={`day-ring__fill${fill > 0 ? ' is-on' : ''}`}
              cx="22"
              cy="22"
              r="18"
              pathLength={100}
              stroke-dashoffset={-start}
              style={{ strokeDasharray: `${String(length * fill)} 100` }}
            />
          </g>
        ))}
      </g>
      <path class="day-ring__check" d="M15 22.5l5 5 9-10" pathLength={1} />
    </svg>
  );
}
