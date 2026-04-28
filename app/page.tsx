"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Link2,
  Plus,
  ShieldAlert,
  Target,
  X,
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
      tone: "text-rose-600",
      ring: "ring-rose-300",
    };
  }
  if (stressRatio >= 0.8) {
    return {
      label: "偏高壓",
      tone: "text-amber-600",
      ring: "ring-amber-300",
    };
  }
  return {
    label: "可控",
    tone: "text-emerald-600",
    ring: "ring-emerald-300",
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
  const [showAddModal, setShowAddModal] = useState(false);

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
  const taskTitleMap = useMemo(
    () => new Map(tasks.map((task) => [task.id, task.title])),
    [tasks],
  );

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
              deadline: new Date(task.deadline.getTime() + 1000 * 60 * 30),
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
    setShowAddModal(false);
  };

  if (!isHydrated) {
    return (
      <main className="h-screen overflow-hidden bg-[#b8d9d9] text-slate-800">
        <div className="mx-auto h-full w-[80vw] max-w-none px-4 py-4 md:px-8">
          <section className="rounded-[2rem] border border-white/55 bg-white/45 p-5 shadow-[0_20px_45px_rgba(15,23,42,0.12)] backdrop-blur-xl">
            <p className="text-sm text-slate-500">系統初始化中...</p>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="h-screen overflow-hidden bg-[#b8d9d9] text-slate-800">
      <div className="mx-auto h-full w-[80vw] max-w-none px-4 py-4 md:px-8">
        <div className="flex h-full flex-col gap-4 rounded-[2rem] border border-white/55 bg-white/45 p-4 shadow-[0_20px_45px_rgba(15,23,42,0.12)] backdrop-blur-xl">
        <header className="shrink-0 rounded-3xl border border-white/60 bg-white/70 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="mt-1 text-2xl font-semibold text-slate-800 md:text-2xl">
                DecisionFlow
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <div
                className={`rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 ring-1 ${stressMeta.ring}`}
              >
                <p className="text-[11px] text-slate-500">系統壓力等級</p>
                <p className={`text-sm font-bold ${stressMeta.tone}`}>{stressMeta.label}</p>
                <p className="text-[11px] text-slate-500">
                  {formatDuration(totalEstimatedMinutes)} /{" "}
                  {formatDuration(availableMinutesUntilFarthestDeadline)}
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-teal-500"
              >
                <Plus className="h-4 w-4" />
                新增 Todo
              </button>
            </div>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-5">
          <section className="min-h-0 rounded-3xl border border-white/60 bg-white/75 p-4 shadow-sm lg:col-span-3">
            {topTask ? (
              <div className="flex h-full flex-col">
                <div className="mb-2 flex items-center gap-2 text-teal-700">
                  <Target className="h-4 w-4" />
                  <p className="text-sm font-semibold tracking-wide">中央聚焦任務</p>
                </div>
                <h2 className="text-xl font-bold text-slate-900">{topTask.title}</h2>
                <p className="mt-2 text-xs text-slate-500">
                  若延遲，將影響
                  {topTask.dependentCount > 0
                    ? ` ${topTask.dependentCount} 個後續任務`
                    : "整體節奏穩定性"}
                  。
                </p>
                <div className="mt-3 grid gap-2 text-xs md:grid-cols-3">
                  <div className="rounded-2xl border border-white/70 bg-white/85 p-2.5">
                    <p className="text-slate-500">AI 分數</p>
                    <p className="text-lg font-bold text-teal-700">{topTask.aiScore}</p>
                  </div>
                  <div className="rounded-2xl border border-white/70 bg-white/85 p-2.5">
                    <p className="text-slate-500">預估耗時</p>
                    <p className="text-lg font-bold text-amber-600">
                      {formatDuration(topTask.estimatedMinutes)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/70 bg-white/85 p-2.5">
                    <p className="text-slate-500">依賴狀態</p>
                    <p className="mt-1 font-semibold">
                      {topTask.blockedBy.length === 0 ? (
                        <span className="text-emerald-600">已解鎖</span>
                      ) : (
                        <span className="text-amber-600">依賴中（{topTask.blockedBy.length}）</span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="mt-auto flex flex-wrap gap-2 pt-3">
                  <button
                    onClick={() => markDone(topTask.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    完成
                  </button>
                  <button
                    onClick={() => postpone(topTask.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    <Clock3 className="h-4 w-4" />
                    延後 30 分鐘
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-700">
                所有任務都完成了，系統壓力歸零。
              </div>
            )}
          </section>

          <section className="flex min-h-0 flex-col rounded-3xl border border-white/60 bg-white/75 p-4 shadow-sm lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-800">智慧待辦清單</h3>
              <p className="text-[11px] text-slate-500">被卡住：{blockedCount}</p>
            </div>

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-visible pr-1">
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
                const dependencyNames = task.dependencies.map(
                  (id) => taskTitleMap.get(id) ?? id,
                );

                return (
                  <article
                    key={task.id}
                    className={`group relative z-0 overflow-visible rounded-xl border p-3 hover:z-30 ${
                      isBlocked
                        ? "border-white/70 bg-white/70"
                        : "border-teal-200/60 bg-teal-50/55"
                    }`}
                  >
                    <div
                      className={`absolute left-0 top-0 h-full ${
                        isBlocked ? "bg-slate-300/50" : "bg-teal-200/60"
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-slate-800">{task.title}</p>
                        <span className="text-xs font-semibold text-teal-700">{task.aiScore}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Zap className="h-3 w-3" />
                          重要性 {task.importance}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ShieldAlert className="h-3 w-3" />
                          難度 {task.difficulty}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3 w-3" />
                          預估 {formatDuration(task.estimatedMinutes)}
                        </span>
                        {task.dependentCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-rose-600">
                            <AlertTriangle className="h-3 w-3" />
                            影響後續 {task.dependentCount} 項
                          </span>
                        )}
                        {isBlocked && (
                          <span className="inline-flex items-center gap-1 text-amber-600">
                            <Link2 className="h-3 w-3" />
                            依賴中
                          </span>
                        )}
                      </div>
                    </div>
                    {dependencyNames.length > 0 && (
                      <div className="pointer-events-none absolute left-16 top-full z-40 mt-2 hidden w-64 rounded-xl border border-slate-200 bg-white/98 p-2.5 text-xs text-slate-700 shadow-[0_18px_40px_rgba(15,23,42,0.18)] group-hover:block">
                        <p className="mb-1 font-semibold text-slate-800">依賴任務</p>
                        <ul className="space-y-1">
                          {dependencyNames.map((name) => (
                            <li key={`${task.id}-${name}`} className="truncate">
                              - {name}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-800">新增 Todo</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="任務名稱"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500"
              />
              <input
                type="datetime-local"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500"
              />
              <label className="text-xs text-slate-600">
                重要性（1-10）
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={newImportance}
                  onChange={(e) => setNewImportance(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <label className="text-xs text-slate-600">
                難度（1-10）
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={newDifficulty}
                  onChange={(e) => setNewDifficulty(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <label className="text-xs text-slate-600">
                預估分鐘
                <input
                  type="number"
                  min={5}
                  value={newEstimatedMinutes}
                  onChange={(e) => setNewEstimatedMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
              <label className="text-xs text-slate-600">
                Dependencies（以逗號分隔 ID）
                <input
                  value={newDependencies}
                  onChange={(e) => setNewDependencies(e.target.value)}
                  placeholder="例如：t1,t3"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500"
                />
              </label>
            </div>
            <button
              onClick={addTodo}
              className="mt-4 inline-flex rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-500"
            >
              加入智慧清單
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
