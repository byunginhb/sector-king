"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/hooks/use-current-user";
import { getWeeklyMatchHomeState } from "@/lib/weekly-match/home-state";
import { trackEvent } from "@/lib/analytics";
import type { ApiResponse } from "@/types";
import type {
  WeeklyMatchEntry,
  WeeklyMatchRound,
  WeeklyMatchSide,
} from "@/lib/weekly-match/types";

const loginHref = "/login?redirect=%2Fweekly-match";
const dateTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

async function getData<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !body.success || !body.data)
    throw new Error("조회에 실패했습니다.", { cause: response.status });
  return body.data;
}

export function WeeklyMatchBoard() {
  const { user, isLoading: authLoading } = useCurrentUser();
  const rounds = useQuery({
    queryKey: ["weekly-match"],
    queryFn: () => getData<{ rounds: WeeklyMatchRound[] }>("/api/weekly-match"),
    retry: false,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const entries = useQuery({
    queryKey: ["me", "weekly-match", user?.id],
    queryFn: () =>
      getData<{ entries: WeeklyMatchEntry[] }>("/api/me/weekly-match"),
    enabled: !!user,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: true,
  });
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, []);

  if (rounds.isPending)
    return (
      <p role="status" className="py-8 text-muted-foreground">
        대진을 불러오는 중입니다.
      </p>
    );
  if (rounds.isError)
    return (
      <div role="alert" className="border-y border-border py-6">
        <p className="mb-3">
          대진을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
        </p>
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() => rounds.refetch()}
        >
          다시 불러오기
        </Button>
      </div>
    );
  if (!rounds.data.rounds.length)
    return (
      <div className="border-y border-border py-8">
        <h2 className="font-display text-2xl font-semibold">
          다음 대진을 준비하고 있습니다
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          거래 일정과 기준 종가 확인을 마친 대진부터 접수합니다. 먼저 섹터
          구성을 살펴보세요.
        </p>
        <Button asChild variant="outline" className="mt-4 min-h-11">
          <Link href="/sectors">섹터 살펴보기</Link>
        </Button>
      </div>
    );

  const { round: featured } = getWeeklyMatchHomeState(rounds.data.rounds, now);
  const history = rounds.data.rounds.filter(
    (round) => round.id !== featured?.id && round.settlement,
  );
  return (
    <div className="space-y-8">
      {user && entries.isError && (
        <div role="alert" className="border-b border-border pb-4">
          <p>내 선택을 불러오지 못했습니다. 다시 불러온 뒤 선택해 주세요.</p>
          {entries.error.cause === 401 ? (
            <Button asChild className="mt-3 min-h-11">
              <Link href={loginHref}>다시 로그인하기</Link>
            </Button>
          ) : (
            <Button
              variant="outline"
              className="mt-3 min-h-11"
              onClick={() => entries.refetch()}
            >
              내 선택 다시 불러오기
            </Button>
          )}
        </div>
      )}
      {featured && (
        <MatchRound
          key={`${featured.id}:${user?.id ?? "anonymous"}`}
          round={featured}
          entry={
            user && !entries.isError
              ? entries.data?.entries.find(
                  (entry) => entry.roundId === featured.id,
                )
              : undefined
          }
          userId={user?.id ?? null}
          authLoading={authLoading}
          entriesLoading={!!user && (entries.isPending || entries.isError)}
          now={now}
        />
      )}
      {history.length > 0 && (
        <details className="border-t border-border pt-4">
          <summary className="min-h-11 cursor-pointer font-semibold">
            지난 결과
          </summary>
          {history.map((round) => (
            <HistoryResult key={round.id} round={round} />
          ))}
        </details>
      )}
    </div>
  );
}

const sides = ["left", "right"] as const;
const percent = (value: number) =>
  (value > 0 ? "+" : "") + value.toFixed(2) + "%";
const draftKey = "weekly-match-choice";

type Evidence = {
  settlementVersion: number | null;
  recent: { from: string; to: string; left: number; right: number } | null;
  drivers: Record<WeeklyMatchSide, { name: string; return: number }> | null;
};

function useEvidence(round: WeeklyMatchRound) {
  return useQuery({
    queryKey: ["weekly-match-evidence", round.id, round.settlement?.version],
    queryFn: () =>
      getData<Evidence>(
        "/api/weekly-match/" + encodeURIComponent(round.id) + "/evidence",
      ),
    staleTime: 60_000,
    retry: false,
  });
}

function HistoryResult({ round }: { round: WeeklyMatchRound }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <details
      className="border-b border-border py-2"
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary className="min-h-11 cursor-pointer py-2 text-sm">
        {round.title}{" "}
        <span className="text-muted-foreground">
          {round.baseDate} ~ {round.endDate}
        </span>
      </summary>
      {expanded && <MatchResult round={round} />}
    </details>
  );
}

function MatchResult({ round }: { round: WeeklyMatchRound }) {
  const evidence = useEvidence(round);
  const settled = round.settlement;
  const version = settled?.version;
  useEffect(() => {
    if (version !== undefined)
      trackEvent("weekly_match_result_view", { round_id: round.id, version });
  }, [round.id, version]);
  if (!settled) return null;
  return (
    <div className="space-y-3 pb-4 text-sm">
      {settled.outcome === "void" ? (
        <p>
          {settled.reason ?? "비교에 필요한 가격 자료를 확인하지 못했습니다."}
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-4">
            {sides.map((side) => {
              const value =
                settled[side === "left" ? "leftReturn" : "rightReturn"];
              const driver =
                evidence.data?.settlementVersion === version
                  ? evidence.data?.drivers?.[side]
                  : undefined;
              return (
                <div key={side} className="border-t border-border pt-3">
                  <dt className="font-medium">{round[side].name}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums">
                    {value === null ? "—" : percent(value)}
                  </dd>
                  {driver && (
                    <dd className="mt-2 text-muted-foreground">
                      변동에 가장 크게 기여한 종목 {driver.name}{" "}
                      <strong>{percent(driver.return)}</strong>
                    </dd>
                  )}
                </div>
              );
            })}
          </dl>
          {settled.leftReturn !== null && settled.rightReturn !== null && (
            <p className="text-muted-foreground">
              구성 종목을 같은 비중으로 계산한 결과, 두 섹터의 차이는{" "}
              {Math.abs(settled.leftReturn - settled.rightReturn).toFixed(2)}
              %p입니다.
            </p>
          )}
          <p className="font-medium">
            {settled.outcome === "tie"
              ? "동률"
              : round[settled.outcome].name + " 우세"}
          </p>
        </>
      )}
      {settled.version > 1 && (
        <p className="text-muted-foreground">
          결과 버전 {settled.version} (정정된 최신 결과)
        </p>
      )}
    </div>
  );
}

function MatchRound({
  round,
  entry,
  userId,
  authLoading,
  entriesLoading,
  now,
}: {
  round: WeeklyMatchRound;
  entry?: WeeklyMatchEntry;
  userId: string | null;
  authLoading: boolean;
  entriesLoading: boolean;
  now: number | null;
}) {
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<WeeklyMatchSide | null>(() => {
    if (!userId || typeof window === "undefined") return null;
    try {
      const stored = window.sessionStorage.getItem(draftKey);
      return sides.find((side) => stored === round.id + ":" + side) ?? null;
    } catch {
      return null;
    }
  });
  const [message, setMessage] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [rejectedByServer, setRejectedByServer] = useState(false);
  const selected = choice ?? entry?.side ?? null;
  const settled = round.settlement;
  const beforeOpen = now === null || now < Date.parse(round.opensAt);
  const closed =
    now === null ||
    now >= Date.parse(round.closesAt) ||
    !!settled ||
    rejectedByServer;
  const open = !closed && !beforeOpen;
  const evidence = useEvidence(round);
  const recent = evidence.data?.recent;
  const seen = useRef(false);
  useEffect(() => {
    if (open && !seen.current) {
      seen.current = true;
      trackEvent("weekly_match_open_view", { round_id: round.id });
    }
  }, [open, round.id]);
  const save = useMutation({
    mutationFn: async (side: WeeklyMatchSide) => {
      const response = await fetch("/api/me/weekly-match", {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roundId: round.id, side }),
      }).catch(() => {
        throw new Error(
          "선택을 저장하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.",
        );
      });
      if (response.status === 401) {
        setNeedsLogin(true);
        throw new Error("로그인이 만료되었습니다. 다시 로그인해 주세요.");
      }
      if (response.status === 409) {
        setRejectedByServer(true);
        void queryClient.invalidateQueries({ queryKey: ["weekly-match"] });
        throw new Error("접수가 마감되었습니다. 최신 대진을 확인해 주세요.");
      }
      const body = (await response.json().catch(() => null)) as ApiResponse<{
        entry: WeeklyMatchEntry;
      }> | null;
      if (!response.ok || !body?.success || !body.data)
        throw new Error("선택을 저장하지 못했습니다. 다시 시도해 주세요.");
      return body.data.entry;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData<{ entries: WeeklyMatchEntry[] }>(
        ["me", "weekly-match", userId],
        (previous) => ({
          entries: [
            ...(previous?.entries ?? []).filter(
              (item) => item.roundId !== saved.roundId,
            ),
            saved,
          ],
        }),
      );
      void queryClient.invalidateQueries({
        queryKey: ["me", "weekly-match-rewards", userId],
      });
      setMessage(`${round[saved.side].name} 선택을 저장했습니다.`);
      setChoice(null);
      try {
        window.sessionStorage.removeItem(draftKey);
      } catch {
        /* Storage can be unavailable. */
      }
      trackEvent(
        entry ? "weekly_match_pick_changed" : "weekly_match_pick_saved",
        { round_id: round.id },
      );
    },
  });
  const disabled =
    !open || authLoading || entriesLoading || save.isPending || needsLogin;
  const resultLabel = !settled
    ? null
    : settled.outcome === "tie"
      ? "동률"
      : settled.outcome === "void"
        ? "무효"
        : "결과 확정";
  const personalResult =
    !entry || !settled
      ? null
      : settled.outcome === "tie" || settled.outcome === "void"
        ? "적중·실패 집계에서 제외됩니다."
        : settled.outcome === entry.side
          ? "내 결과: 적중"
          : "내 결과: 실패";

  return (
    <section
      aria-labelledby={`match-${round.id}`}
      className="border-y border-border py-6 sm:py-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id={`match-${round.id}`}
            className="min-w-0 break-words font-display text-2xl font-semibold"
          >
            {round.title}
          </h2>
          <p className="mt-2 text-sm tabular-nums text-muted-foreground">
            비교 기간 {round.baseDate} ~ {round.endDate}
          </p>
        </div>
        <div className="text-right">
          {round.participantCount !== undefined &&
            round.participantCount >= 40 && (
              <p className="mb-1 text-sm text-muted-foreground">
                {round.participantCount.toLocaleString("ko-KR")}명{" "}
                {closed || beforeOpen || settled ? "참여" : "참여 중"}
              </p>
            )}
          <p className="text-sm font-medium">
            {settled
              ? resultLabel
              : beforeOpen
                ? "접수 예정"
                : closed
                  ? "접수 마감"
                  : "선택 접수 중"}
          </p>
        </div>
      </div>

      {!settled && recent && (
        <div className="mt-5 border-y border-border py-4">
          <p className="text-sm font-medium">대진 전 구성 종목의 최근 흐름</p>
          <dl className="mt-2 grid grid-cols-2 gap-4">
            {sides.map((side) => (
              <div key={side}>
                <dt className="text-sm text-muted-foreground">
                  {round[side].name}
                </dt>
                <dd className="text-xl font-semibold tabular-nums">
                  {percent(recent[side])}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">
            {recent.from} ~ {recent.to} 시장 스냅샷 · 동일 비중 · 과거 흐름
            참고용
          </p>
        </div>
      )}
      {open && !recent && !evidence.isPending && (
        <p className="mt-4 text-sm text-muted-foreground">
          최근 비교 자료를 표시할 수 없습니다. 아래 구성 종목에서 각 섹터를
          살펴보세요.
        </p>
      )}
      {!settled && (
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          {sides.map((side) => (
            <Link
              key={side}
              href={"/sectors/" + encodeURIComponent(round[side].id)}
              className="text-info underline underline-offset-4"
            >
              {round[side].name} 분석 보기
            </Link>
          ))}
        </div>
      )}
      {open && (
        <form
          className="mt-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (selected && userId && !disabled) {
              setMessage("");
              save.mutate(selected);
            }
          }}
        >
          <fieldset disabled={disabled}>
            <legend className="mb-3 text-sm font-medium">
              {round.endDate.slice(5).replace("-", "/")}까지 어느 섹터의 가격
              변동률이 더 높을까요?
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {sides.map((side) => (
                <label
                  key={side}
                  className="flex min-h-16 cursor-pointer items-center gap-3 rounded-md border border-border px-4 py-3 hover:bg-surface-2 has-[:checked]:border-primary has-[:checked]:bg-accent"
                >
                  <input
                    className="h-5 w-5 shrink-0 accent-primary"
                    type="radio"
                    name={"side-" + round.id}
                    value={side}
                    checked={selected === side}
                    onChange={() => {
                      setChoice(side);
                      setMessage("");
                      save.reset();
                    }}
                  />
                  <span className="font-semibold">{round[side].name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              마감{" "}
              <time dateTime={round.closesAt}>
                {dateTime.format(new Date(round.closesAt))}
              </time>{" "}
              (한국시간)
            </p>
            {authLoading ? (
              <p role="status" className="text-sm">
                로그인 확인 중
              </p>
            ) : !userId || needsLogin ? (
              selected && (
                <Button asChild className="min-h-11">
                  <Link
                    href={loginHref}
                    onClick={() => {
                      try {
                        window.sessionStorage.setItem(
                          draftKey,
                          round.id + ":" + selected,
                        );
                      } catch {
                        /* Storage can be unavailable. */
                      }
                    }}
                  >
                    로그인하고 선택 저장
                  </Link>
                </Button>
              )
            ) : (
              <Button
                type="submit"
                className="min-h-11"
                disabled={disabled || !selected}
                aria-busy={save.isPending}
              >
                {save.isPending
                  ? "선택 저장 중"
                  : entry
                    ? "선택 변경 저장"
                    : "선택 저장"}
              </Button>
            )}
          </div>
          {userId && entriesLoading && (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              내 선택 확인 전에는 저장할 수 없습니다.
            </p>
          )}
        </form>
      )}
      {entry && (
        <p className="mt-3 text-sm">
          <span>내 선택:</span> <strong>{round[entry.side].name}</strong>
          {closed ? " (잠김)" : ""}
        </p>
      )}
      {save.isError && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {save.error.message}
        </p>
      )}
      {message && (
        <p role="status" className="mt-2 text-sm text-success">
          {message}
        </p>
      )}
      {!settled && !open && (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {beforeOpen ? (
            <>
              접수 시작{" "}
              <time dateTime={round.opensAt}>
                {dateTime.format(new Date(round.opensAt))}
              </time>{" "}
              (한국시간)
            </>
          ) : now !== null && now < Date.parse(round.endsAt) ? (
            <>
              비교가 진행 중입니다.{" "}
              <time dateTime={round.endsAt}>
                {dateTime.format(new Date(round.endsAt))}
              </time>{" "}
              (한국시간) 이후 종가를 확인해 결과를 공개합니다.
            </>
          ) : (
            "종가와 기업 행사를 확인하고 있습니다. 검증이 끝나면 이 페이지에서 결과를 볼 수 있습니다."
          )}
        </p>
      )}
      {settled && (
        <div className="mt-5">
          <MatchResult round={round} />
          {personalResult && (
            <p className="text-sm font-semibold">{personalResult}</p>
          )}
        </div>
      )}

      <details className="mt-4 border-t border-border pt-3 text-sm">
        <summary className="min-h-11 cursor-pointer rounded-sm py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2">
          섹터별 구성 종목
        </summary>
        <div className="grid gap-5 pb-2 sm:grid-cols-2">
          {(["left", "right"] as const).map((side) => (
            <div key={side}>
              <h3 className="mb-2 font-semibold">{round[side].name}</h3>
              <ul className="space-y-1 text-muted-foreground">
                {round[side].tickers.map((ticker) => (
                  <li key={ticker.ticker}>
                    {ticker.name}{" "}
                    <span className="tabular-nums">({ticker.ticker})</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
