import { MemberApiError } from "@/lib/member-api";
import { refreshOfficeRooms, resetOfficeRooms, useOfficeRoomStore } from "@/lib/stores/office-room-store";

const ACTIVE_MS = 15_000; // 오피스나 사무실 화면을 보고 있을 때
const SLOW_MS = 60_000; // 다른 탭, 다른 화면, 자리 비움. 서버는 신호가 3분 끊기면 룸을 비우므로 그보다 충분히 짧아야 한다
const MAX_RETRY_MS = 120_000;
const IDLE_MS = 10 * 60_000; // 마우스나 키보드를 이만큼 쓰지 않으면 자리 비움
const JUST_CHECKED_MS = 2_000;
const LOGIN_FAILURE_LIMIT = 3;
const ACTIVITY_EVENTS = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"];

export type OfficeRoomSync = { setOfficeScreen: (officeScreen: boolean) => void; stop: () => void };

// 내 룸을 유지하는 신호와 상태 확인을 주기적으로 보낸다. 오피스 화면이 아니고 내 룸도 없으면 쉰다.
export function startOfficeRoomSync(): OfficeRoomSync {
  let timer: number | undefined;
  let officeScreen = false;
  let running = false;
  let stopped = false;
  let failures = 0;
  let loginFailures = 0;
  let lastCheckAt = -Infinity;
  let lastActivityAt = Date.now();

  const isIdle = () => Date.now() - lastActivityAt >= IDLE_MS;

  function interval(): number | null {
    const { rooms } = useOfficeRoomStore.getState();
    if (!officeScreen && rooms !== null && !rooms.some((room) => room.is_mine)) return null;
    const base = officeScreen && !document.hidden && !isIdle() ? ACTIVE_MS : SLOW_MS;
    return failures === 0 ? base : Math.min(base * 2 ** failures, MAX_RETRY_MS);
  }

  function schedule(): void {
    window.clearTimeout(timer);
    const wait = interval();
    if (stopped || running || wait === null) return;
    timer = window.setTimeout(check, Math.max(0, lastCheckAt + wait - Date.now()));
  }

  async function check(): Promise<void> {
    window.clearTimeout(timer);
    if (stopped || running) return;
    running = true;
    lastCheckAt = Date.now();
    try {
      await refreshOfficeRooms();
      failures = 0;
      loginFailures = 0;
    } catch (error) {
      if (!stopped) handleFailure(error);
    } finally {
      running = false;
      schedule();
    }
  }

  function handleFailure(error: unknown): void {
    const status = error instanceof MemberApiError ? error.status : 0;
    failures += 1;
    // 연결 문제로도 401이 한두 번 올 수 있어 바로 비우지 않는다. 403은 들어올 수 없는 사람이라는 확실한 답이다.
    loginFailures = status === 401 ? loginFailures + 1 : 0;
    if (status === 403 || loginFailures >= LOGIN_FAILURE_LIMIT) {
      stop();
      resetOfficeRooms();
    } else {
      useOfficeRoomStore.setState({ unstable: true });
    }
  }

  function checkNow(): void {
    if (Date.now() - lastCheckAt < JUST_CHECKED_MS) schedule();
    else void check();
  }

  function handleVisibility(): void {
    if (document.hidden) {
      schedule();
      return;
    }
    lastActivityAt = Date.now();
    checkNow();
  }

  function handleActivity(): void {
    const wasIdle = isIdle();
    lastActivityAt = Date.now();
    if (wasIdle) checkNow();
  }

  function stop(): void {
    stopped = true;
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", handleVisibility);
    window.removeEventListener("online", checkNow);
    for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, handleActivity);
  }

  document.addEventListener("visibilitychange", handleVisibility);
  window.addEventListener("online", checkNow);
  for (const name of ACTIVITY_EVENTS) window.addEventListener(name, handleActivity, { passive: true });

  return {
    setOfficeScreen(next) {
      officeScreen = next;
      if (next) checkNow();
      else schedule();
    },
    stop,
  };
}
