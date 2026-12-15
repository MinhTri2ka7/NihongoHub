"use client";
import { useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { useAdminList } from "../hooks/use-admin-list";
import { contentSchemas } from "../schemas/learning.schema";
import type { ContentKind, ContentRecord } from "../schemas/learning.schema";
import { ContentEditor } from "../components/content-editor";
import { contentLabels } from "../components/content-fields";
import { ListState, Pagination, StatusBadge } from "../components/admin-common";
import { grammarTypeLabels } from "../components/grammar-question-editor";
import { importLibraryCsv } from "../services/learning-api";
import { adminError } from "../services/admin-api";
import common from "../admin.module.css";
import styles from "../learning.module.css";

const valueLabels: Record<string, string> = {
  word: "Từ",
  reading: "Cách đọc",
  meaning: "Nghĩa",
  level: "JLPT",
  category: "Danh mục",
  stageCount: "Số chặng",
  wordCount: "Số từ",
  questionCount: "Số câu",
  stageNumber: "Chặng",
  pointCount: "Số mẫu",
  pattern: "Cấu trúc",
  orderIndex: "Thứ tự",
  sectionOrder: "Thứ tự",
  typeKey: "Dạng câu",
  questionOrder: "Thứ tự",
  jlptLevel: "JLPT",
  quizType: "Loại",
};
const columns: Record<ContentKind, string[]> = {
  word: ["reading", "meaning", "level", "stageCount", "quizCount"],
  vocabularyTopic: ["stageCount", "orderIndex"],
  vocabularyStage: ["stageNumber", "level", "wordCount"],
  quiz: ["quizType", "questionCount", "wordCount"],
  grammarTopic: ["jlptLevel", "category", "stageCount"],
  grammarStage: ["stageNumber", "pointCount", "questionCount"],
  grammarPoint: ["pattern", "orderIndex"],
  grammarSection: ["sectionOrder"],
  grammarQuestion: ["typeKey", "questionOrder"],
};
valueLabels.quizCount = "Số quiz";
const recordLabel = (record: ContentRecord) => {
  const row = record as Record<string, unknown>;
  return String(row.word ?? row.name ?? row.title ?? row.prompt ?? record.id);
};
function display(value: unknown, key: string) {
  if (value === null || value === undefined) return "—";
  if (key === "quizType")
    return value === "custom" ? "Câu hỏi A–D" : "Quiz từ vựng";
  if (key === "typeKey")
    return grammarTypeLabels[String(value)] ?? String(value);
  return String(value);
}

function LibraryImport({ onImported }: { onImported: () => void }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function upload(file: File) {
    setError("");
    setMessage("");
    if (
      !file.name.toLowerCase().endsWith(".csv") ||
      file.size === 0 ||
      file.size > 1048576
    ) {
      setError("Chọn file .csv có nội dung, tối đa 1 MiB.");
      return;
    }
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    setPending(true);
    try {
      const result = await importLibraryCsv(file, controller.signal);
      if (!controller.signal.aborted) {
        setMessage(`Đã nhập ${result.importedCount} từ vào kho chung.`);
        onImported();
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(adminError(cause));
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  function sample() {
    const blob = new Blob(
      [
        "\uFEFFword,reading,meaning,example,level\n学校,がっこう,trường học,学校へ行きます。,N5\n",
      ],
      { type: "text/csv;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "tu-vung-mau.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return (
    <section className={styles.importPanel}>
      <div>
        <strong>Nhập từ bằng CSV</strong>
        <p>Tối đa 500 từ/file · 1 MiB · UTF-8</p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={common.outline} onClick={sample}>
          Tải CSV mẫu
        </button>
        <label className={`${common.outline} ${styles.fileButton}`}>
          {pending ? "Đang nhập…" : "Chọn file CSV"}
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={pending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
      </div>
      {message && (
        <p role="status" className={common.success}>
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className={common.error}>
          {error}
        </p>
      )}
    </section>
  );
}

function ContentTable({
  kind,
  path,
  parentId,
  onChild,
}: {
  kind: ContentKind;
  path: string;
  parentId?: string;
  onChild?: (record: ContentRecord, mode?: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [level, setLevel] = useState("");
  const [quizType, setQuizType] = useState("");
  const [editing, setEditing] = useState<string | null | undefined>();
  const [notice, setNotice] = useState("");
  const schema: z.ZodType<ContentRecord> = contentSchemas[kind];
  const list = useAdminList(path, schema, {
    page,
    pageSize: 20,
    search,
    ...(status ? { status } : {}),
    ...(level ? { level } : {}),
    ...(quizType ? { quizType } : {}),
  });
  const hasStatus = [
    "vocabularyTopic",
    "vocabularyStage",
    "quiz",
    "grammarTopic",
    "grammarQuestion",
  ].includes(kind);
  const hasLevel = ["word", "vocabularyStage", "grammarTopic"].includes(kind);
  const childLabel =
    kind === "vocabularyTopic" || kind === "grammarTopic"
      ? "Chặng"
      : kind === "grammarStage"
        ? "Mẫu ngữ pháp"
        : kind === "grammarPoint"
          ? "Bài lý thuyết"
          : undefined;
  return (
    <>
      <div className={styles.listHeading}>
        <div>
          <h2>{contentLabels[kind]}</h2>
          <p>{list.data ? `${list.data.total} mục` : "Quản lý nội dung"}</p>
        </div>
        <Button
          onClick={() => {
            setNotice("");
            setEditing(null);
          }}
        >
          ＋ Thêm {contentLabels[kind].toLowerCase()}
        </Button>
      </div>
      {notice && (
        <p role="status" className={common.success}>
          {notice}
        </p>
      )}
      {kind === "word" && <LibraryImport onImported={list.reload} />}
      <section className={common.card}>
        <div className={common.toolbar}>
          <input
            aria-label={`Tìm ${contentLabels[kind].toLowerCase()}`}
            type="search"
            maxLength={100}
            placeholder="Tìm nội dung…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          {hasStatus && (
            <select
              aria-label="Lọc trạng thái"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="draft">Bản nháp</option>
              <option value="published">Đã xuất bản</option>
            </select>
          )}
          {hasLevel && (
            <select
              aria-label="Lọc JLPT"
              value={level}
              onChange={(e) => {
                setLevel(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả JLPT</option>
              {["N5", "N4", "N3", "N2", "N1"].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          )}
          {kind === "quiz" && (
            <select
              aria-label="Lọc loại quiz"
              value={quizType}
              onChange={(e) => {
                setQuizType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả loại quiz</option>
              <option value="custom">Câu hỏi A–D</option>
              <option value="vocabulary">Quiz từ vựng</option>
            </select>
          )}
        </div>
        <ListState
          loading={list.loading}
          error={list.error}
          empty={!list.data?.items.length}
          retry={list.reload}
        />
        {!list.loading && !list.error && list.data && (
          <>
            {list.data.items.length > 0 && (
              <div className={common.tableScroll}>
                <table>
                  <thead>
                    <tr>
                      <th>Nội dung</th>
                      {columns[kind].map((key) => (
                        <th key={key}>{valueLabels[key] ?? key}</th>
                      ))}
                      {hasStatus && <th>Trạng thái</th>}
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.data.items.map((record) => {
                      const row = record as Record<string, unknown>;
                      return (
                        <tr key={record.id}>
                          <td>
                            <button
                              type="button"
                              className={common.textButton}
                              onClick={() => {
                                if (childLabel && onChild) onChild(record);
                                else setEditing(record.id);
                              }}
                            >
                              {recordLabel(record)}
                            </button>
                            {row.slug ? (
                              <small>{String(row.slug)}</small>
                            ) : null}
                          </td>
                          {columns[kind].map((key) => (
                            <td
                              key={key}
                              className={
                                key === "meaning" || key === "pattern"
                                  ? styles.longCell
                                  : undefined
                              }
                            >
                              {display(row[key], key)}
                            </td>
                          ))}
                          {hasStatus && (
                            <td>
                              <StatusBadge
                                value={String(row.status)}
                                label={
                                  row.status === "published"
                                    ? "Đã xuất bản"
                                    : "Bản nháp"
                                }
                              />
                            </td>
                          )}
                          <td>
                            <div className={styles.tableActions}>
                              <button
                                type="button"
                                className={common.outline}
                                onClick={() => setEditing(record.id)}
                              >
                                Sửa
                              </button>
                              {childLabel && onChild && (
                                <button
                                  type="button"
                                  className={common.outline}
                                  onClick={() => onChild(record)}
                                >
                                  {childLabel} →
                                </button>
                              )}
                              {kind === "grammarStage" && onChild && (
                                <button
                                  type="button"
                                  className={common.outline}
                                  onClick={() => onChild(record, "questions")}
                                >
                                  Câu hỏi →
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              page={page}
              pageSize={20}
              total={list.data.total}
              onChange={setPage}
            />
          </>
        )}
      </section>
      {editing !== undefined && (
        <ContentEditor
          key={editing ?? "new"}
          kind={kind}
          path={path}
          id={editing ?? undefined}
          parentId={parentId}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            setNotice("Đã lưu nội dung.");
            list.reload();
          }}
        />
      )}
    </>
  );
}

export function AdminQuizzes() {
  return (
    <>
      <div className={common.heading}>
        <div>
          <h1>Quản lý Quiz</h1>
          <p>Soạn câu hỏi A–D hoặc tạo bộ luyện tập từ kho từ vựng</p>
        </div>
      </div>
      <ContentTable kind="quiz" path="/admin/quizzes" />
    </>
  );
}
export function AdminVocabulary() {
  const [tab, setTab] = useState<"topics" | "words">("topics");
  const [topic, setTopic] = useState<ContentRecord>();
  return (
    <>
      <div className={common.heading}>
        <div>
          <h1>Quản lý Từ vựng</h1>
          <p>Chủ đề, chặng luyện tập và thư viện từ dùng chung</p>
        </div>
      </div>
      <div
        className={common.segmented}
        role="group"
        aria-label="Quản lý từ vựng"
      >
        <button
          type="button"
          aria-pressed={tab === "topics"}
          onClick={() => {
            setTab("topics");
            setTopic(undefined);
          }}
        >
          Chủ đề & chặng
        </button>
        <button
          type="button"
          aria-pressed={tab === "words"}
          onClick={() => {
            setTab("words");
            setTopic(undefined);
          }}
        >
          Kho từ vựng
        </button>
      </div>
      {topic && (
        <nav className={styles.breadcrumbs} aria-label="Đường dẫn nội dung">
          <button type="button" onClick={() => setTopic(undefined)}>
            Chủ đề từ vựng
          </button>
          <span>/</span>
          <strong>{recordLabel(topic)}</strong>
        </nav>
      )}
      {tab === "words" ? (
        <ContentTable key="words" kind="word" path="/admin/vocabulary/words" />
      ) : topic ? (
        <ContentTable
          key={topic.id}
          kind="vocabularyStage"
          path={`/admin/vocabulary/topics/${topic.id}/stages`}
          parentId={topic.id}
        />
      ) : (
        <ContentTable
          key="topics"
          kind="vocabularyTopic"
          path="/admin/vocabulary/topics"
          onChild={setTopic}
        />
      )}
    </>
  );
}
export function AdminGrammar() {
  const [topic, setTopic] = useState<ContentRecord>();
  const [stage, setStage] = useState<ContentRecord>();
  const [point, setPoint] = useState<ContentRecord>();
  const [mode, setMode] = useState<"points" | "questions">("points");
  let kind: ContentKind = "grammarTopic";
  let path = "/admin/grammar/topics";
  let parentId: string | undefined;
  if (point) {
    kind = "grammarSection";
    path = `/admin/grammar/points/${point.id}/sections`;
    parentId = point.id;
  } else if (stage) {
    kind = mode === "questions" ? "grammarQuestion" : "grammarPoint";
    path = `/admin/grammar/stages/${stage.id}/${mode}`;
    parentId = stage.id;
  } else if (topic) {
    kind = "grammarStage";
    path = `/admin/grammar/topics/${topic.id}/stages`;
    parentId = topic.id;
  }
  function open(record: ContentRecord, next?: string) {
    if (kind === "grammarTopic") {
      setTopic(record);
      setStage(undefined);
      setPoint(undefined);
    } else if (kind === "grammarStage") {
      setStage(record);
      setPoint(undefined);
      setMode(next === "questions" ? "questions" : "points");
    } else if (kind === "grammarPoint") setPoint(record);
  }
  return (
    <>
      <div className={common.heading}>
        <div>
          <h1>Quản lý Ngữ pháp</h1>
          <p>Soạn bài lý thuyết và câu hỏi theo chủ đề, chặng</p>
        </div>
      </div>
      {topic && (
        <nav className={styles.breadcrumbs} aria-label="Đường dẫn nội dung">
          <button
            type="button"
            onClick={() => {
              setTopic(undefined);
              setStage(undefined);
              setPoint(undefined);
            }}
          >
            Chủ đề ngữ pháp
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => {
              setStage(undefined);
              setPoint(undefined);
            }}
          >
            {recordLabel(topic)}
          </button>
          {stage && (
            <>
              <span>/</span>
              <button type="button" onClick={() => setPoint(undefined)}>
                {recordLabel(stage)}
              </button>
            </>
          )}
          {point && (
            <>
              <span>/</span>
              <strong>{recordLabel(point)}</strong>
            </>
          )}
        </nav>
      )}
      {stage && !point && (
        <div
          className={common.segmented}
          role="group"
          aria-label="Nội dung chặng ngữ pháp"
        >
          <button
            type="button"
            aria-pressed={mode === "points"}
            onClick={() => setMode("points")}
          >
            Mẫu ngữ pháp
          </button>
          <button
            type="button"
            aria-pressed={mode === "questions"}
            onClick={() => setMode("questions")}
          >
            Câu hỏi luyện tập
          </button>
        </div>
      )}
      <ContentTable
        key={`${kind}:${path}`}
        kind={kind}
        path={path}
        parentId={parentId}
        onChild={open}
      />
    </>
  );
}
