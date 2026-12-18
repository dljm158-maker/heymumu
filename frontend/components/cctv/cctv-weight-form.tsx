"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Send } from "lucide-react";
import type { MapMetric, MetricKey } from "@/lib/cctv-map-data";
import { sendWeights } from "@/lib/seoul-weights-api";
import type { WeightRequest, WeightSendStatus } from "@/lib/seoul-weights-api";

const INITIAL_WEIGHT = 20;

// 지표별 배분 비중(0~100%)을 막대로 정하고 '전송'을 누르면 백엔드(POST /seoul/weights)로 보낸다.
// 배분 계산은 아직 하지 않는다. 화면에는 백엔드가 돌려준 문구만 보여 준다.
export function CctvWeightForm({ metrics }: { metrics: MapMetric[] }) {
  const [weights, setWeights] = useState<Record<MetricKey, number>>(
    () => Object.fromEntries(metrics.map((metric) => [metric.key, INITIAL_WEIGHT])) as Record<MetricKey, number>,
  );
  const [status, setStatus] = useState<WeightSendStatus>({ kind: "idle" });
  const weightTotal = Object.values(weights).reduce((sum, weight) => sum + weight, 0);

  function handleChange(key: MetricKey, value: number) {
    setWeights({ ...weights, [key]: value });
    setStatus({ kind: "idle" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = Object.fromEntries(
      metrics.map((metric) => [`${metric.key}_weight`, weights[metric.key]]),
    ) as WeightRequest;
    setStatus({ kind: "sending" });
    setStatus(await sendWeights(request));
  }

  return (
    <form
      aria-label="지표별 배분 비중"
      className="flex flex-col gap-2.5 rounded-lg border border-[#e3e6ec] p-3 text-[12px]"
      onSubmit={handleSubmit}
    >
      <h4 className="text-[14px] font-bold">지표별 배분 비중</h4>
      {metrics.map((metric) => (
        <div key={metric.key}>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={`cctv-weight-${metric.key}`}>{metric.shortLabel}</label>
            <output className="font-bold tabular-nums" htmlFor={`cctv-weight-${metric.key}`}>
              {weights[metric.key]}%
            </output>
          </div>
          <input
            className="h-6 w-full cursor-pointer accent-[#a50f15]"
            id={`cctv-weight-${metric.key}`}
            max={100}
            min={0}
            onChange={(event) => handleChange(metric.key, Number(event.target.value))}
            step={1}
            type="range"
            value={weights[metric.key]}
          />
        </div>
      ))}
      <div className="flex items-center justify-between border-t border-[#e3e6ec] pt-2 text-[13px]">
        <span className="font-bold">합계</span>
        <output className="font-bold tabular-nums">{weightTotal}%</output>
      </div>
      <button
        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md bg-[#1f1f1f] px-3 font-bold text-white hover:bg-[#333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a50f15] disabled:opacity-60"
        disabled={status.kind === "sending"}
        type="submit"
      >
        <Send aria-hidden="true" className="size-3.5" />
        {status.kind === "sending" ? "전송 중…" : "전송"}
      </button>
      <p aria-live="polite" className="min-h-4 leading-snug">
        {status.kind === "sent" && <span className="text-[#1a7f37]">{status.message}</span>}
        {status.kind === "invalid" && <span className="text-[#a50f15]">{status.message}</span>}
        {status.kind === "failed" && <span className="text-[#a50f15]">서버에 보내지 못했습니다. 잠시 후 다시 눌러 주세요.</span>}
      </p>
    </form>
  );
}
