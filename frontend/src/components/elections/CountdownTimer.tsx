"use client";

import { useEffect, useState } from "react";

interface Props { endTime: string; compact?: boolean; }

function diff(endTime: string) {
  const delta = Math.max(0, new Date(endTime).getTime() - Date.now());
  const s = Math.floor(delta / 1000);
  return {
    days:    Math.floor(s / 86400),
    hours:   Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    expired: delta === 0,
  };
}

export function CountdownTimer({ endTime, compact }: Props) {
  const [time, setTime] = useState(diff(endTime));

  useEffect(() => {
    const id = setInterval(() => setTime(diff(endTime)), 1000);
    return () => clearInterval(id);
  }, [endTime]);

  if (time.expired) {
    return <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Ended</span>;
  }

  if (compact) {
    return (
      <span className="text-xs font-medium tabular-nums" style={{ color: "var(--accent)" }}>
        {time.days > 0 && `${time.days}d `}
        {String(time.hours).padStart(2,"0")}:{String(time.minutes).padStart(2,"0")}:{String(time.seconds).padStart(2,"0")}
      </span>
    );
  }

  return (
    <div className="flex gap-4">
      {[
        { label: "Days", val: time.days    },
        { label: "Hrs",  val: time.hours   },
        { label: "Min",  val: time.minutes },
        { label: "Sec",  val: time.seconds },
      ].map(({ label, val }) => (
        <div key={label} className="text-center">
          <div
            className="text-2xl font-semibold tabular-nums leading-none"
            style={{ color: "var(--text-primary)" }}
          >
            {String(val).padStart(2, "0")}
          </div>
          <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{label}</div>
        </div>
      ))}
    </div>
  );
}
