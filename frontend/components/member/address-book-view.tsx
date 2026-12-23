"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  addAddressBookEntry,
  deleteAddressBookEntry,
  getAddressBook,
  updateAddressBookEntry,
} from "@/lib/address-book-api";
import type { AddressBookEntry, AddressBookInput, AddressBookResult } from "@/lib/address-book-api";
import { useMemberStore } from "@/lib/stores/member-store";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; book: AddressBookResult };
type Editing = { mode: "add" } | { mode: "edit"; entry: AddressBookEntry } | null;

const ALL_TEAMS = "all";
const EMPTY_INPUT: AddressBookInput = { name: "", email: "", team: "", role: "" };

// /address-book: 명단 회원 주소록. 사무실에 들어갈 수 있는 사람은 모두 조회·검색·팀 필터·이메일 복사를 쓸 수 있고, 추가·수정·삭제는 관리자만 한다.
// 관리자가 이메일을 누르면 받는 사람이 채워진 메일 쓰기 화면으로 간다. (자동으로 보내지 않는다)
export function AddressBookView() {
  const profile = useMemberStore((state) => state.profile);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState("");
  const [team, setTeam] = useState(ALL_TEAMS);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<AddressBookEntry | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let ignore = false;
    getAddressBook()
      .then((book): LoadState => ({ status: "ready", book }))
      .catch((error: unknown): LoadState => ({
        status: "error",
        message: error instanceof Error ? error.message : "주소록을 불러오지 못했습니다.",
      }))
      .then((next) => {
        if (!ignore) setState(next);
      });
    return () => {
      ignore = true;
    };
  }, [reload]);

  const book = state.status === "ready" ? state.book : null;
  const entries = useMemo(() => {
    if (!book) return [];
    const words = query.trim().toLowerCase();
    return book.entries.filter(
      (entry) =>
        (team === ALL_TEAMS || entry.team === team) &&
        (!words || entry.name.toLowerCase().includes(words) || entry.email.includes(words)),
    );
  }, [book, query, team]);

  if (!profile) return null;
  const canEdit = book?.can_edit === true;
  const back = profile.is_admin ? { href: "/admin/mail-manager", label: "메일 관리로" } : { href: "/mypage", label: "My Page로" };

  async function handleCopy(entry: AddressBookEntry) {
    try {
      await navigator.clipboard.writeText(entry.email);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId((current) => (current === entry.id ? null : current)), 1500);
    } catch {
      setNotice("이메일을 복사하지 못했습니다. 직접 선택해 복사해 주세요.");
    }
  }

  function refresh(message: string) {
    setNotice(message);
    setState({ status: "loading" });
    setReload((count) => count + 1);
  }

  return (
    <main className="mx-auto grid w-full max-w-[1100px] flex-1 content-start gap-5 px-8 pt-7 pb-10 max-[900px]:px-4">
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-[650] text-[#586273] dark:text-[#a3a7ba]">
        <Link className="inline-flex items-center gap-1.5 hover:text-inherit hover:underline" href={back.href}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {back.label}
        </Link>
        {!profile.is_admin && (
          <Link className="hover:text-inherit hover:underline" href="/office">
            사무실로
          </Link>
        )}
      </div>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold max-[600px]:text-[24px]">주소록</h1>
          <p className="text-[14px] text-[#586273] dark:text-[#a3a7ba]">
            {canEdit ? "이메일을 누르면 받는 사람이 채워진 메일 쓰기 화면으로 가요." : "팀원 연락처를 찾아 이메일을 복사할 수 있어요."}
          </p>
        </div>
        {canEdit && (
          <Button onClick={() => setEditing({ mode: "add" })}>
            <Plus aria-hidden="true" />
            회원 추가
          </Button>
        )}
      </header>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8a8a8a]" />
          <Input
            aria-label="이름 또는 이메일 검색"
            className="h-10 pl-9 text-[14px] md:text-[14px]"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="이름 또는 이메일 검색"
            type="search"
            value={query}
          />
        </div>
        <NativeSelect aria-label="팀 필터" className="h-10 min-w-[140px]" onChange={(event) => setTeam(event.target.value)} value={team}>
          <NativeSelectOption value={ALL_TEAMS}>모든 팀</NativeSelectOption>
          {(book?.teams ?? []).map((name) => (
            <NativeSelectOption key={name} value={name}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      {notice && (
        <p className="bg-[#eef8f3] px-3 py-2 text-[14px] text-[#1f6f5c] dark:bg-[#16302a] dark:text-[#7ee0b8]" role="status">
          {notice}
        </p>
      )}

      {state.status === "loading" ? (
        <p className="py-10 text-center text-[14px] text-[#6b7280]" role="status">
          주소록을 불러오는 중입니다.
        </p>
      ) : state.status === "error" ? (
        <Alert role="alert">{state.message}</Alert>
      ) : state.book.entries.length === 0 ? (
        <p className="py-10 text-center text-[14px] text-[#6b7280]">
          {canEdit ? "주소록이 비어 있습니다. 회원 추가 버튼이나 Supabase에서 CSV를 가져와 채워 주세요." : "주소록이 비어 있습니다."}
        </p>
      ) : (
        <section aria-label="회원 목록">
          <p className="mb-2 text-[13px] text-[#6b7280] dark:text-[#a3a7ba]">
            {entries.length}명 / 전체 {state.book.entries.length}명
          </p>
          {/* 넓은 화면은 표, 휴대폰은 카드처럼 쌓인다. */}
          <ul className="divide-y border dark:divide-[#2f3247] dark:border-[#2f3247]">
            <li
              aria-hidden="true"
              className="grid grid-cols-[1fr_1.6fr_80px_1fr_auto] gap-3 bg-[#f4f5f7] px-4 py-2 text-[13px] font-[650] text-[#586273] max-[760px]:hidden dark:bg-[#1e2030] dark:text-[#a3a7ba]"
            >
              <span>이름</span>
              <span>이메일</span>
              <span>팀</span>
              <span>담당 기능</span>
              <span className="w-[88px]" />
            </li>
            {entries.map((entry) => (
              <li
                className="grid grid-cols-[1fr_1.6fr_80px_1fr_auto] items-center gap-3 px-4 py-3 text-[15px] max-[760px]:grid-cols-[1fr_auto] max-[760px]:gap-1"
                key={entry.id}
              >
                <span className="font-[650] break-words max-[760px]:col-start-1">{entry.name}</span>
                <span className="min-w-0 break-all max-[760px]:col-start-1 max-[760px]:text-[14px]">
                  {canEdit ? (
                    <Link
                      className="text-[#2f6fd6] underline-offset-[3px] hover:underline dark:text-[#8db4ff]"
                      href={`/admin/mail-manager?to=${encodeURIComponent(entry.email)}`}
                    >
                      {entry.email}
                    </Link>
                  ) : (
                    entry.email
                  )}
                </span>
                <span className="text-[14px] max-[760px]:col-start-1 max-[760px]:text-[13px] max-[760px]:text-[#6b7280]">
                  {entry.team}
                  <span className="hidden max-[760px]:inline"> · {entry.role || "-"}</span>
                </span>
                <span className="text-[14px] max-[760px]:hidden">{entry.role || "-"}</span>
                <span className="flex w-[88px] justify-end gap-1 max-[760px]:col-start-2 max-[760px]:row-span-3 max-[760px]:row-start-1 max-[760px]:w-auto max-[760px]:flex-col">
                  <Button aria-label={`${entry.name} 이메일 복사`} onClick={() => handleCopy(entry)} size="icon" variant="ghost">
                    {copiedId === entry.id ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                  </Button>
                  {canEdit && (
                    <>
                      <Button aria-label={`${entry.name} 수정`} onClick={() => setEditing({ mode: "edit", entry })} size="icon" variant="ghost">
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button aria-label={`${entry.name} 삭제`} onClick={() => setDeleting(entry)} size="icon" variant="ghost">
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {entries.length === 0 && <p className="py-8 text-center text-[14px] text-[#6b7280]">조건에 맞는 회원이 없습니다.</p>}
        </section>
      )}

      {canEdit && book && (
        <>
          <EntryDialog
            editing={editing}
            onClose={() => setEditing(null)}
            onSaved={(message) => {
              setEditing(null);
              refresh(message);
            }}
            teams={book.teams}
          />
          <DeleteDialog
            entry={deleting}
            onClose={() => setDeleting(null)}
            onDeleted={(message) => {
              setDeleting(null);
              refresh(message);
            }}
          />
        </>
      )}
    </main>
  );
}

// 회원 추가·수정 창 (관리자)
function EntryDialog({
  editing,
  teams,
  onClose,
  onSaved,
}: {
  editing: Editing;
  teams: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open={editing !== null}>
      <DialogContent className="sm:max-w-[440px]">
        {editing && (
          <EntryForm
            initial={editing.mode === "edit" ? editing.entry : EMPTY_INPUT}
            key={editing.mode === "edit" ? editing.entry.id : "add"}
            onCancel={onClose}
            onSaved={onSaved}
            targetId={editing.mode === "edit" ? editing.entry.id : null}
            teams={teams}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EntryForm({
  initial,
  targetId,
  teams,
  onCancel,
  onSaved,
}: {
  initial: AddressBookInput;
  targetId: number | null;
  teams: string[];
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const [input, setInput] = useState<AddressBookInput>({
    name: initial.name,
    email: initial.email,
    team: initial.team || teams[0] || "",
    role: initial.role,
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (targetId === null) await addAddressBookEntry(input);
      else await updateAddressBookEntry(targetId, input);
      onSaved(targetId === null ? `${input.name}님을 추가했습니다.` : `${input.name}님 정보를 바꿨습니다.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  const field = (key: keyof AddressBookInput) => ({
    value: input[key],
    onChange: (event: { target: { value: string } }) => setInput({ ...input, [key]: event.target.value }),
  });

  return (
    <form className="grid gap-4" onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>{targetId === null ? "회원 추가" : "회원 정보 수정"}</DialogTitle>
        <DialogDescription>주소록과 로그인 명단에 함께 반영돼요.</DialogDescription>
      </DialogHeader>
      {error && <Alert role="alert">{error}</Alert>}
      <div className="grid gap-2">
        <Label htmlFor="entry-name">이름</Label>
        <Input id="entry-name" maxLength={50} required {...field("name")} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="entry-email">이메일</Label>
        <Input id="entry-email" maxLength={254} required type="email" {...field("email")} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="entry-team">팀</Label>
        <NativeSelect className="w-full" id="entry-team" {...field("team")}>
          {teams.map((name) => (
            <NativeSelectOption key={name} value={name}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="entry-role">담당 기능</Label>
        <Input id="entry-role" maxLength={30} placeholder="예: 타로" {...field("role")} />
      </div>
      <DialogFooter>
        <Button onClick={onCancel} type="button" variant="outline">
          취소
        </Button>
        <Button disabled={saving} type="submit">
          {saving ? "저장 중..." : "저장"}
        </Button>
      </DialogFooter>
    </form>
  );
}

// 삭제 전 확인창 (관리자)
function DeleteDialog({
  entry,
  onClose,
  onDeleted,
}: {
  entry: AddressBookEntry | null;
  onClose: () => void;
  onDeleted: (message: string) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (!entry) return;
    setError("");
    setBusy(true);
    try {
      await deleteAddressBookEntry(entry.id);
      onDeleted(`${entry.name}님을 주소록에서 삭제했습니다.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "삭제하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          setError("");
          onClose();
        }
      }}
      open={entry !== null}
    >
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>회원을 삭제할까요?</DialogTitle>
          <DialogDescription>
            {entry ? `${entry.name}님이 주소록과 로그인 명단에서 빠지고, 바로 팀 공간에 들어올 수 없게 돼요.` : ""}
          </DialogDescription>
        </DialogHeader>
        {error && <Alert role="alert">{error}</Alert>}
        <DialogFooter>
          <Button onClick={onClose} type="button" variant="outline">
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
