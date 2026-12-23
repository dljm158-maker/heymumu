"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trash2, X, ZoomIn } from "lucide-react";
import { findAgent } from "@/lib/agents.config";
import { deleteGameReport, getGameReports } from "@/lib/game-report-api";
import type { GameReport } from "@/lib/game-report-api";
import { AgentAvatar } from "@/components/admin/agent-avatar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; reports: GameReport[] };

const DATE_FORMAT = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" });
const LINK_PATTERN = /(https:\/\/[^\s<>()]+)/;

function dateLabel(reportDate: string): string {
  return DATE_FORMAT.format(new Date(`${reportDate}T00:00:00`));
}

// 메모지: 노란 종이, 윗부분 띠, 줄 간격 28px에 맞춘 줄무늬
const paperClass = "bg-[#fff8d6] text-[#3b3524] dark:bg-[#38331f] dark:text-[#f1e9cc]";
const stripClass = "bg-[#f6dc7a] dark:bg-[#5a4f24]";
const linesClass =
  "bg-[repeating-linear-gradient(transparent_0_27px,#eadfae_27px_28px)] leading-[28px] dark:bg-[repeating-linear-gradient(transparent_0_27px,#544b2c_27px_28px)]";

// /admin/gamer: 게임 개발실. 보고 루틴이 저장한 개발 보고서를 날짜별 메모로 보여 준다. (AdminGuard 안에서 쓴다)
// 보기와 삭제는 백엔드 /game-reports가 관리자인지 따로 확인한다.
export function GameDevRoom() {
  const agent = findAgent("gamer");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reload, setReload] = useState(0);
  const [opened, setOpened] = useState<GameReport | null>(null);
  const [deleting, setDeleting] = useState<GameReport | null>(null);

  useEffect(() => {
    let ignore = false;
    getGameReports()
      .then((reports): LoadState => ({ status: "ready", reports }))
      .catch((error: unknown): LoadState => ({
        status: "error",
        message: error instanceof Error ? error.message : "보고서를 불러오지 못했습니다.",
      }))
      .then((next) => {
        if (!ignore) setState(next);
      });
    return () => {
      ignore = true;
    };
  }, [reload]);

  function refresh() {
    setState({ status: "loading" });
    setReload((count) => count + 1);
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1100px] px-8 pt-7 pb-10 text-[#333] dark:text-foreground max-[900px]:px-4">
      <Link
        className="inline-flex items-center gap-1.5 text-[15px] font-[650] text-[#586273] hover:text-inherit hover:underline dark:text-[#a3a7ba]"
        href="/admin"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        관리자 화면으로 돌아가기
      </Link>

      <header className="mt-5 flex flex-wrap items-center gap-4">
        {agent && (
          <span className="grid size-14 flex-none place-items-center overflow-hidden bg-[#e4e8f0] dark:bg-[#2a2d40]">
            <AgentAvatar className="size-full" look={agent.look} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-[30px] font-bold max-[600px]:text-[24px]">게임 개발실</h1>
          <p className="text-[15px] text-[#586273] dark:text-[#a3a7ba]">게이머가 남긴 개발 보고서를 날짜별로 모아 둡니다.</p>
        </div>
      </header>

      <section aria-labelledby="game-report-title" className="mt-8">
        <h2 className="mb-4 border-b border-[#333] pb-3 text-[20px] font-bold dark:border-[#6a6e86]" id="game-report-title">
          지난밤 개발 보고
        </h2>
        {state.status === "loading" ? (
          <p className="py-10 text-center text-[14px] text-[#6b7280] dark:text-[#a3a7ba]" role="status">
            보고서를 불러오는 중입니다.
          </p>
        ) : state.status === "error" ? (
          <div className="grid justify-items-start gap-3">
            <Alert role="alert">{state.message}</Alert>
            <Button onClick={refresh} variant="outline">
              다시 시도
            </Button>
          </div>
        ) : state.reports.length === 0 ? (
          <p className="py-10 text-center text-[15px] text-[#6b7280] dark:text-[#a3a7ba]">
            아직 저장된 보고서가 없어요. 보고 루틴이 보고서를 보내면 날짜별로 쌓여요.
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-5 max-[900px]:grid-cols-2 max-[600px]:grid-cols-1">
            {state.reports.map((report) => (
              <ReportMemo key={report.report_date} onDelete={() => setDeleting(report)} onOpen={() => setOpened(report)} report={report} />
            ))}
          </ul>
        )}
      </section>

      <ReportDialog onClose={() => setOpened(null)} report={opened} />
      <DeleteDialog
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          setDeleting(null);
          refresh();
        }}
        report={deleting}
      />
    </main>
  );
}

// 하루치 메모. 종이를 누르거나 돋보기를 누르면 크게 열린다.
function ReportMemo({ report, onOpen, onDelete }: { report: GameReport; onOpen: () => void; onDelete: () => void }) {
  const label = dateLabel(report.report_date);
  const iconClass = "text-inherit hover:bg-black/10 dark:hover:bg-white/15";
  return (
    <li className={`flex flex-col shadow-[0_3px_10px_rgba(0,0,0,0.18)] ${paperClass}`} data-report={report.report_date}>
      <div className={`flex items-center gap-1 py-1.5 pr-1.5 pl-4 ${stripClass}`}>
        <h3 className="min-w-0 flex-1 text-[15px] font-bold">{label}</h3>
        <Button aria-label={`${label} 보고서 크게 보기`} className={iconClass} onClick={onOpen} size="icon" title="크게 보기" variant="ghost">
          <ZoomIn aria-hidden="true" />
        </Button>
        <Button aria-label={`${label} 보고서 삭제`} className={iconClass} onClick={onDelete} size="icon" title="삭제" variant="ghost">
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      <button
        aria-label={`${label} 보고서 열기`}
        className="cursor-pointer px-4 pt-1 pb-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c79a00]"
        onClick={onOpen}
        type="button"
      >
        <span className={`block h-[196px] overflow-hidden text-[14px] break-words whitespace-pre-wrap ${linesClass}`}>{report.body}</span>
      </button>
    </li>
  );
}

// 크게 본 보고서. 버튼은 오른쪽 위 닫기(X) 하나뿐이다.
function ReportDialog({ report, onClose }: { report: GameReport | null; onClose: () => void }) {
  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open={report !== null}>
      <DialogContent
        className={`flex max-h-[88dvh] flex-col gap-0 overflow-hidden rounded-none p-0 sm:max-w-[820px] ${paperClass}`}
        overlayClassName="bg-black/45"
        showCloseButton={false}
      >
        {report && (
          <>
            <div className={`flex flex-none items-center gap-3 py-2.5 pr-2.5 pl-6 max-[600px]:pl-4 ${stripClass}`}>
              <DialogTitle className="min-w-0 flex-1 text-[19px] font-bold">{dateLabel(report.report_date)}</DialogTitle>
              <DialogClose
                aria-label="닫기"
                render={<Button className="text-inherit hover:bg-black/10 dark:hover:bg-white/15" size="icon" title="닫기" variant="ghost" />}
              >
                <X aria-hidden="true" className="size-5" />
              </DialogClose>
            </div>
            <div className="min-h-[50dvh] overflow-y-auto px-6 pt-1 pb-6 max-[600px]:px-4">
              <p className={`min-h-full text-[16px] break-words whitespace-pre-wrap ${linesClass}`}>
                <ReportText text={report.body} />
              </p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// 보고서 글 속의 https 주소(커밋 링크 등)만 새 탭 링크로 바꾼다. 나머지는 글자 그대로 보여 준다.
function ReportText({ text }: { text: string }) {
  return text.split(LINK_PATTERN).map((part, index) =>
    index % 2 === 1 ? (
      <a className="break-all text-[#1f5fbf] underline dark:text-[#9cc2ff]" href={part} key={index} rel="noopener noreferrer" target="_blank">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

// 삭제 전 확인창. 지운 보고서는 되돌릴 수 없다.
function DeleteDialog({ report, onClose, onDeleted }: { report: GameReport | null; onClose: () => void; onDeleted: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function close() {
    setError("");
    onClose();
  }

  async function handleDelete() {
    if (!report) return;
    setError("");
    setBusy(true);
    try {
      await deleteGameReport(report.report_date);
      onDeleted();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "삭제하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog onOpenChange={(open) => !open && close()} open={report !== null}>
      <DialogContent className="sm:max-w-[400px]" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>보고서를 삭제할까요?</DialogTitle>
          <DialogDescription>{report ? `${dateLabel(report.report_date)} 보고서가 지워지고 되돌릴 수 없어요.` : ""}</DialogDescription>
        </DialogHeader>
        {error && <Alert role="alert">{error}</Alert>}
        <DialogFooter>
          <Button onClick={close} type="button" variant="outline">
            취소
          </Button>
          <Button disabled={busy} onClick={handleDelete} type="button" variant="destructive">
            {busy ? "삭제 중..." : "삭제"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
