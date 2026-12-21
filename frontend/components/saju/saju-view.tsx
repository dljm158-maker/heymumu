"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer, PageContent } from "@/components/site/page-container";
import { getSajuPillars } from "@/lib/saju-api";
import type { Pillar, PillarCharacter, SajuElement, SajuResult } from "@/lib/saju-api";
import { cn } from "@/lib/utils";

// 만세력 자료(persona/data)가 있는 기간
const MIN_DATE = "1970-01-01";
const MAX_DATE = "2026-12-31";

const frameClass = "border border-[#333] dark:border-[#6a6e86]";
const mutedClass = "text-[#586273] dark:text-[#a3a7ba]";

const ELEMENT_VIEW: Record<SajuElement, { label: string; className: string }> = {
  wood: { label: "나무(목)", className: "bg-[#e3f3e6] text-[#1c5a2c] dark:bg-[#1d3a26] dark:text-[#a5e3b4]" },
  fire: { label: "불(화)", className: "bg-[#fde7e4] text-[#9b2a1c] dark:bg-[#472320] dark:text-[#ffb4a8]" },
  earth: { label: "흙(토)", className: "bg-[#f8eed3] text-[#705000] dark:bg-[#40351a] dark:text-[#f2d58a]" },
  metal: { label: "쇠(금)", className: "bg-[#eceef3] text-[#3f4757] dark:bg-[#343746] dark:text-[#dfe2ec]" },
  water: { label: "물(수)", className: "bg-[#e1ecfa] text-[#1d4a80] dark:bg-[#1c3049] dark:text-[#a9cdf7]" },
};

function toKorean(pillar: Pillar) {
  return pillar.stem.korean + pillar.branch.korean;
}

function CharacterBox({ character }: { character: PillarCharacter }) {
  const element = ELEMENT_VIEW[character.element];
  return (
    <div className={cn("flex flex-col items-center gap-1 py-4", element.className)}>
      <span className="text-[44px] leading-none font-bold max-[480px]:text-[34px]" lang="zh-Hant">
        {character.hanja}
      </span>
      <span className="text-[16px] font-bold">{character.korean}</span>
      <span className="text-[13px]">{element.label}</span>
    </div>
  );
}

function PillarCard({ title, meaning, pillar }: { title: string; meaning: string; pillar: Pillar }) {
  return (
    <li className={cn("min-w-0 flex-1", frameClass)}>
      <h3 className="px-2 py-3 text-center text-[17px] font-bold">
        {title}
        <span className={cn("block text-[13px] font-normal", mutedClass)}>{meaning}</span>
      </h3>
      <CharacterBox character={pillar.stem} />
      <CharacterBox character={pillar.branch} />
      <p className="py-3 text-center text-[17px] font-bold">{toKorean(pillar)}</p>
    </li>
  );
}

function SajuResultSection({ result }: { result: SajuResult }) {
  const { lunar_date: lunar, solar_term_notice: notice } = result;
  const [year, month, day] = result.birth_date.split("-").map(Number);
  const yearChanges = notice !== null && toKorean(notice.previous_year_pillar) !== toKorean(result.year_pillar);

  return (
    <section aria-labelledby="saju-result-title" className="mt-8">
      <h2 className="text-[22px] font-bold" id="saju-result-title">
        {year}년 {month}월 {day}일의 사주
      </h2>
      <p className={cn("mt-1 text-[15px]", mutedClass)}>
        음력 {lunar.year}년 {lunar.is_leap_month && "윤"}
        {lunar.month}월 {lunar.day}일
      </p>
      <ul className="mt-4 flex gap-3 max-[480px]:gap-2">
        <PillarCard meaning="태어난 해" pillar={result.year_pillar} title="연주" />
        <PillarCard meaning="태어난 달" pillar={result.month_pillar} title="월주" />
        <PillarCard meaning="태어난 날" pillar={result.day_pillar} title="일주" />
      </ul>
      {notice && (
        <p className="mt-4 border border-[#d9a400] p-3 text-[15px] leading-relaxed dark:border-[#ffd166]" id="saju-term-notice">
          이날 {notice.changes_at}쯤 {notice.term_name}이 들어 {yearChanges ? "해와 달이" : "달이"} 바뀝니다. 그 전에 태어났다면{" "}
          {yearChanges && `연주는 ${toKorean(notice.previous_year_pillar)}, `}
          월주는 {toKorean(notice.previous_month_pillar)}입니다. 시각은 15분쯤 차이 날 수 있습니다.
        </p>
      )}
      <ul className={cn("mt-4 list-disc pl-5 text-[14px] leading-relaxed", mutedClass)}>
        <li>해와 달은 음력 설이 아니라 입춘 같은 절기를 기준으로 나눕니다.</li>
        <li>태어난 시간으로 보는 시주와 성격·운세 풀이는 아직 없습니다.</li>
        <li>밤 11시 이후에 태어났다면 일주를 다음 날로 보는 방식도 있습니다.</li>
      </ul>
    </section>
  );
}

export function SajuView() {
  const [birthDate, setBirthDate] = useState("");
  const [result, setResult] = useState<SajuResult | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    setResult(null);
    try {
      setResult(await getSajuPillars(birthDate));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "사주를 불러오지 못했습니다.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <PageContainer aria-labelledby="saju-title">
      <PageContent className="max-w-[760px] pt-8">
        <h1 className="text-[32px] font-bold max-[480px]:text-[26px]" id="saju-title">
          사주팔자
        </h1>
        <p className={cn("mt-2 text-[16px]", mutedClass)}>생년월일을 넣으면 태어난 해·달·날의 기둥을 보여 드립니다.</p>

        <form className={cn("mt-6 flex flex-wrap items-end gap-3 p-5", frameClass)} onSubmit={handleSubmit}>
          <div className="min-w-[200px] flex-1">
            <Label className="mb-2 text-[15px] font-bold" htmlFor="saju-birth-date">
              생년월일 (양력)
            </Label>
            <Input
              aria-describedby="saju-birth-help"
              className={cn("h-12 rounded-none px-3 text-[17px] md:text-[17px] dark:[color-scheme:dark]", frameClass)}
              id="saju-birth-date"
              max={MAX_DATE}
              min={MIN_DATE}
              onChange={(event) => setBirthDate(event.target.value)}
              required
              type="date"
              value={birthDate}
            />
          </div>
          <Button
            className="h-12 rounded-none bg-[#111] px-6 text-[16px] font-[650] text-white hover:bg-[#333] disabled:opacity-60 dark:bg-[#e6e7ee] dark:text-[#15161f] dark:hover:bg-white"
            disabled={isLoading}
            type="submit"
          >
            {isLoading ? "계산 중" : "사주 보기"}
          </Button>
          <p className={cn("w-full text-[14px]", mutedClass)} id="saju-birth-help">
            1970년부터 2026년까지 볼 수 있습니다. 입력한 날짜는 저장하지 않습니다.
          </p>
        </form>

        <div aria-live="polite">
          {error && (
            <p className="mt-4 bg-[#fdecea] p-3 text-[15px] text-[#9b1c1c] dark:bg-[#3b1d22] dark:text-[#ff9c9c]">{error}</p>
          )}
          {result && <SajuResultSection result={result} />}
        </div>
      </PageContent>
    </PageContainer>
  );
}
