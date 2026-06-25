"use client";

interface DealerControlsProps {
  onNext: () => void;
  nextDisabled: boolean;
  tableLabel: string;
}

export function DealerControls({ onNext, nextDisabled, tableLabel }: DealerControlsProps) {
  return (
    <div className="flex w-full max-w-5xl items-center justify-between px-2">
      <h1 className="text-lg font-semibold text-zinc-100">{tableLabel}</h1>
      <button
        type="button"
        onClick={onNext}
        disabled={nextDisabled}
        className="rounded-full bg-emerald-600 px-6 py-3 text-base font-semibold text-white shadow transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
      >
        次の人へ →
      </button>
    </div>
  );
}
