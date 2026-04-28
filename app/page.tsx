"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Link2,
  ShieldAlert,
  Target,
  Zap,
} from "lucide-react";

type TaskStatus = "todo" | "in_progress" | "done";

interface Task {
  id: string;
  title: string;
  importance: number; // 1-10
  difficulty: number; // 1-10
  estimatedMinutes: number;
  deadline: Date;
  dependencies: string[];
  status: TaskStatus;
}

interface TaskWithScore extends Task {
  aiScore: number;
  blockedBy: string[];
  dependentCount: number;
}

function createSampleTasks(baseMs: number): Task[] {
  return [
    {
      id: "t1",
      title: "整理客戶需求訪談重點",
      importance: 9,
      difficulty: 5,
      estimatedMinutes: 90,
      deadline: new Date(baseMs + 1000 * 60 * 60 * 8),
      dependencies: [],
      status: "todo",
    },
    {
      id: "t2",
      title: "撰寫第一版策略簡報",
      importance: 10,
      difficulty: 7,
      estimatedMinutes: 150,
      deadline: new Date(baseMs + 1000 * 60 * 60 * 20),
      dependencies: ["t1"],
      status: "todo",
    },
    {
      id: "t3",
      title: "準備週三跨部門同步會議",
      importance: 8,
      difficulty: 4,
      estimatedMinutes: 60,
      deadline: new Date(baseMs + 1000 * 60 * 60 * 12),
      dependencies: ["t1"],
      status: "todo",
    },
    {
      id: "t4",
      title: "提交預算審核表",
      importance: 7,
      difficulty: 3,
      estimatedMinutes: 40,
      deadline: new Date(baseMs + 1000 * 60 * 60 * 6),
      dependencies: [],
      status: "todo",
    },
    {
      id: "t5",
      title: "彙整本週決策回顧報告",
      importance: 8,
      difficulty: 6,
      estimatedMinutes: 100,
      deadline: new Date(baseMs + 1000 * 60 * 60 * 30),
      dependencies: ["t2", "t3"],
      status: "todo",
    },
  ];
}

const MINUTES_PER_DAY = 16 * 60;

function calculatePriority(task: Task, allTasks: Task[]): number {
  const now = Date.now();
  const deadlineMs = task.deadline.getTime();
  const remainingHours = Math.max((deadlineMs - now) / (1000 * 60 * 60), 0.25);

  const importanceScore = task.importance * 8; // 最重要權重
  const urgencyScore = (1 / remainingHours) * 80;
  const difficultyScore = task.difficulty * 1.6;

  const dependentCount = allTasks.filter((t) =>
    t.dependencies.includes(task.id),
  ).length;
  const dependencyBoost = dependentCount * 9; // 關鍵路徑加權

  return Number(
    (
      importanceScore +
      urgencyScore +
      difficultyScore +
      dependencyBoost
    ).toFixed(2),
  );
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function getStressMeta(stressRatio: number): {
  label: string;
  tone: string;
  ring: string;
} {
  if (stressRatio >= 1.1) {
    return {
      label: "紅色警戒",
      tone: "text-rose-300",
      ring: "ring-rose-500/40",
    };
  }
  if (stressRatio >= 0.8) {
    return {
      label: "偏高壓",
      tone: "text-amber-300",
      ring: "ring-amber-500/40",
    };
  }
  return {
    label: "可控",
    tone: "text-emerald-300",
    ring: "ring-emerald-500/40",
  };
}

export default function HomePage() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newImportance, setNewImportance] = useState(7);
  const [newDifficulty, setNewDifficulty] = useState(5);
  const [newEstimatedMinutes, setNewEstimatedMinutes] = useState(60);
  const [newDeadline, setNewDeadline] = useState("");
  const [newDependencies, setNewDependencies] = useState("");

  useEffect(() => {
    setTasks(createSampleTasks(Date.now()));
    setIsHydrated(true);
  }, []);

  const {
    topTask,
    backlog,
    totalEstimatedMinutes,
    availableMinutesUntilFarthestDeadline,
    blockedCount,
  } = useMemo(() => {
    const activeTasks = tasks.filter((t) => t.status !== "done");
    const doneIds = new Set(tasks.filter((t) => t.status === "done").map((t) => t.id));

    const enriched: TaskWithScore[] = activeTasks
      .map((task) => {
        const blockedBy = task.dependencies.filter((id) => !doneIds.has(id));
        const dependentCount = activeTasks.filter((t) =>
          t.dependencies.includes(task.id),
        ).length;
        return {
          ...task,
          aiScore: calculatePriority(task, activeTasks),
          blockedBy,
          dependentCount,
        };
      })
      .sort((a, b) => b.aiScore - a.aiScore);

    const totalEstimated = activeTasks.reduce(
      (sum, task) => sum + task.estimatedMinutes,
      0,
    );

    const now = Date.now();
    const farthestDeadlineMs =
      activeTasks.length > 0
        ? Math.max(...activeTasks.map((t) => t.deadline.getTime()))
        : now;
    const daysWindow = Math.max(
      (farthestDeadlineMs - now) / (1000 * 60 * 60 * 24),
      0.25,
    );
    const availableMinutes = Math.floor(daysWindow * MINUTES_PER_DAY);

    return {
      topTask: enriched[0],
      backlog: enriched.slice(1),
      totalEstimatedMinutes: totalEstimated,
      availableMinutesUntilFarthestDeadline: availableMinutes,
      blockedCount: enriched.filter((t) => t.blockedBy.length > 0).length,
    };
  }, [tasks]);

  const stressRatio =
    availableMinutesUntilFarthestDeadline > 0
      ? totalEstimatedMinutes / availableMinutesUntilFarthestDeadline
      : 1.2;
  const stressMeta = getStressMeta(stressRatio);

  const markDone = (id: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, status: "done" } : task,
      ),
    );
  };

  const postpone = (id: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id
          ? {
              ...task,
              deadline: new Date(task.deadline.getTime() + 1000 * 60 * 60 * 2),
            }
          : task,
      ),
    );
  };

  const addTodo = () => {
    const title = newTitle.trim();
    if (!title) return;

    const dependencyIds = newDependencies
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    const parsedDeadline = newDeadline
      ? new Date(newDeadline)
      : new Date(Date.now() + 1000 * 60 * 60 * 24);

    const nextTask: Task = {
      id: `t${Date.now()}`,
      title,
      importance: Math.max(1, Math.min(10, newImportance)),
      difficulty: Math.max(1, Math.min(10, newDifficulty)),
      estimatedMinutes: Math.max(5, newEstimatedMinutes),
      deadline: parsedDeadline,
      dependencies: dependencyIds,
      status: "todo",
    };

    setTasks((prev) => [...prev, nextTask]);
    setNewTitle("");
    setNewDependencies("");
    setNewDeadline("");
    setNewEstimatedMinutes(60);
    setNewImportance(7);
    setNewDifficulty(5);
  };

  if (!isHydrated) {
    return (
      <main className="min-h-screen bg-[#070b14] text-slate-100">
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
          <section className="rounded-2xl border border-indigo-500/30 bg-[#11172a] p-5">
            <p className="text-sm text-slate-300">系統初始化中...</p>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#070b14] text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-8">
        <header className="rounded-2xl border border-indigo-500/30 bg-gradient-to-r from-[#11172a] via-[#121024] to-[#151025] p-5 shadow-[0_0_45px_rgba(99,102,241,0.2)]">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-indigo-300/80">
                Vibe-Driven Decision Scheduler
              </p>
              <h1 className="mt-1 text-xl font-semibold text-white md:text-2xl">
                決策作戰指揮中心
              </h1>
            </div>
            <div
              className={`rounded-xl border border-white/10 bg-black/30 px-4 py-3 ring-1 ${stressMeta.ring}`}
            >
              <p className="text-xs text-slate-400">系統壓力等級</p>
              <p className={`mt-1 text-lg font-bold ${stressMeta.tone}`}>
                {stressMeta.label}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                需求 {formatDuration(totalEstimatedMinutes)} / 可用{" "}
                {formatDuration(availableMinutesUntilFarthestDeadline)}
              </p>
            </div>
          </div>
        </header>

        {topTask ? (
          <section className="rounded-2xl border border-fuchsia-500/40 bg-[#0d1020] p-6 shadow-[0_0_50px_rgba(192,38,211,0.18)]">
            <div className="mb-4 flex items-center gap-2 text-fuchsia-300">
              <Target className="h-5 w-5" />
              <p className="text-sm font-semibold tracking-wide">中央聚焦任務</p>
            </div>
            <h2 className="text-2xl font-bold text-white md:text-3xl">
              {topTask.title}
            </h2>
            <p className="mt-3 text-sm text-slate-300">
              AI 推薦原因：重要性高，且目前分數最高。若延遲，將影響
              {topTask.dependentCount > 0
                ? ` ${topTask.dependentCount} 個後續任務`
                : "整體節奏穩定性"}
              。
            </p>

            <div className="mt-5 grid gap-3 text-sm md:grid-cols-3">
              <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                <p className="text-slate-400">AI 分數</p>
                <p className="mt-1 text-xl font-bold text-indigo-300">{topTask.aiScore}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                <p className="text-slate-400">預估耗時</p>
                <p className="mt-1 text-xl font-bold text-cyan-300">
                  {formatDuration(topTask.estimatedMinutes)}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                <p className="text-slate-400">依賴狀態</p>
                <p className="mt-1 text-sm font-semibold">
                  {topTask.blockedBy.length === 0 ? (
                    <span className="text-emerald-300">已解鎖，可開工</span>
                  ) : (
                    <span className="text-amber-300">
                      依賴中（{topTask.blockedBy.length} 項未完成）
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => markDone(topTask.id)}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-emerald-400"
              >
                <CheckCircle2 className="h-4 w-4" />
                完成任務
              </button>
              <button
                onClick={() => postpone(topTask.id)}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
              >
                <Clock3 className="h-4 w-4" />
                延後 2 小時
              </button>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-6 text-emerald-200">
            所有任務都完成了，系統壓力歸零。
          </section>
        )}

        <section className="rounded-2xl border border-cyan-700/40 bg-[#081421] p-5">
          <h3 className="mb-4 text-lg font-semibold text-cyan-300">新增你的 Todo</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="任務名稱"
              className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
            />
            <input
              type="datetime-local"
              value={newDeadline}
              onChange={(e) => setNewDeadline(e.target.value)}
              className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
            />
            <label className="text-xs text-slate-300">
              重要性（1-10）
              <input
                type="number"
                min={1}
                max={10}
                value={newImportance}
                onChange={(e) => setNewImportance(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
              />
            </label>
            <label className="text-xs text-slate-300">
              難度（1-10）
              <input
                type="number"
                min={1}
                max={10}
                value={newDifficulty}
                onChange={(e) => setNewDifficulty(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
              />
            </label>
            <label className="text-xs text-slate-300">
              預估分鐘
              <input
                type="number"
                min={5}
                value={newEstimatedMinutes}
                onChange={(e) => setNewEstimatedMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
              />
            </label>
            <label className="text-xs text-slate-300">
              Dependencies（以逗號分隔 ID）
              <input
                value={newDependencies}
                onChange={(e) => setNewDependencies(e.target.value)}
                placeholder="例如：t1,t3"
                className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
              />
            </label>
          </div>
          <button
            onClick={addTodo}
            className="mt-4 inline-flex rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-black transition hover:bg-cyan-300"
          >
            加入智慧清單
          </button>
        </section>

        <section className="rounded-2xl border border-slate-700/60 bg-[#0b1020] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-white">智慧待辦清單</h3>
            <p className="text-xs text-slate-400">被卡住任務：{blockedCount} 項</p>
          </div>

          <div className="space-y-3">
            {backlog.map((task) => {
              const progress = Math.max(
                5,
                Math.min(
                  100,
                  ((task.deadline.getTime() - Date.now()) /
                    (1000 * 60 * 60 * 48)) *
                    100,
                ),
              );
              const isBlocked = task.blockedBy.length > 0;

              return (
                <article
                  key={task.id}
                  className={`relative overflow-hidden rounded-xl border p-4 ${
                    isBlocked
                      ? "border-slate-700 bg-slate-900/70"
                      : "border-indigo-800/60 bg-indigo-950/30"
                  }`}
                >
                  <div
                    className={`absolute left-0 top-0 h-full ${
                      isBlocked ? "bg-slate-700/20" : "bg-indigo-500/20"
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-4">
                      <p className="font-medium text-slate-100">{task.title}</p>
                      <span className="text-sm font-semibold text-indigo-300">
                        {task.aiScore}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5" />
                        重要性 {task.importance}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        難度 {task.difficulty}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock3 className="h-3.5 w-3.5" />
                        {formatDuration(task.estimatedMinutes)}
                      </span>
                      {task.dependentCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-rose-300">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          關鍵路徑 +{task.dependentCount}
                        </span>
                      )}
                      {isBlocked && (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Link2 className="h-3.5 w-3.5" />
                          依賴中
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
