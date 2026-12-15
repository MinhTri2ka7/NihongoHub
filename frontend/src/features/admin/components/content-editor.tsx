"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Drawer, ListState } from "./admin-common";
import { ContentFields, contentLabels } from "./content-fields";
import { WordPicker } from "./word-picker";
import { QuizQuestionsEditor } from "./quiz-questions-editor";
import { TheoryEditor } from "./theory-editor";
import { GrammarQuestionEditor } from "./grammar-question-editor";
import { ContentPreview } from "./content-preview";
import { useContentDetail } from "../hooks/use-content-detail";
import { useContentEditor } from "../hooks/use-content-editor";
import type {
  ContentKind,
  ContentRecord,
  PickedWord,
  QuizQuestion,
  TheoryBlock,
} from "../schemas/learning.schema";
import styles from "../learning.module.css";
import common from "../admin.module.css";

function ContentEditorForm({
  kind,
  path,
  record,
  onSaved,
  onClose,
  parentId,
}: {
  kind: ContentKind;
  path: string;
  record?: ContentRecord;
  onSaved: (record: ContentRecord) => void;
  onClose: () => void;
  parentId?: string;
}) {
  const editor = useContentEditor(kind, path, record, onSaved);
  const [preview, setPreview] = useState(false);
  function close() {
    if (editor.pending) return;
    if (!editor.dirty || window.confirm("Bỏ các thay đổi chưa lưu và đóng?"))
      onClose();
  }
  function change(key: string, value: unknown) {
    if (key === "quizType" && value !== editor.values.quizType) {
      const hasContent =
        (editor.values.questions as unknown[]).length ||
        (editor.values.wordIds as unknown[]).length;
      if (
        hasContent &&
        !window.confirm("Đổi loại quiz sẽ bỏ nội dung đang soạn. Tiếp tục?")
      )
        return;
      editor.patch({ quizType: value, questions: [], wordIds: [] });
    } else editor.change(key, value);
  }
  const initialWords = record && "words" in record ? (record.words ?? []) : [];
  const subtitle =
    kind === "word" && record
      ? `${Number((record as Record<string, unknown>).stageCount ?? 0)} chặng · ${Number((record as Record<string, unknown>).quizCount ?? 0)} quiz dùng chung`
      : "";
  return (
    <Drawer
      wide
      title={`${record ? "Chỉnh sửa" : "Thêm"} ${contentLabels[kind].toLowerCase()}`}
      onClose={close}
    >
      <form
        noValidate
        className={`${common.form} ${styles.editor}`}
        onSubmit={(e) => {
          e.preventDefault();
          void editor.submit();
        }}
      >
        <fieldset disabled={editor.pending}>
          {kind === "word" && (
            <p className={styles.hint}>
              {subtitle && `${subtitle}. `}Sửa từ trong kho chung sẽ cập nhật
              nội dung ở các chặng và quiz đang sử dụng từ này.
            </p>
          )}
          {(kind === "vocabularyTopic" || kind === "grammarTopic") &&
            !record && (
              <p className={styles.hint}>
                Tạo bản nháp, thêm chặng và nội dung, sau đó xuất bản chủ đề.
              </p>
            )}
          <div className={styles.modeSwitch}>
            <button
              type="button"
              aria-pressed={!preview}
              onClick={() => setPreview(false)}
            >
              Soạn nội dung
            </button>
            <button
              type="button"
              aria-pressed={preview}
              onClick={() => setPreview(true)}
            >
              Xem trước
            </button>
          </div>
          <div hidden={preview}>
            <ContentFields
              kind={kind}
              values={editor.values}
              change={change}
              editing={Boolean(record)}
            />
            {(kind === "vocabularyStage" ||
              (kind === "quiz" && editor.values.quizType === "vocabulary")) && (
              <WordPicker
                ids={editor.values.wordIds as string[]}
                initialWords={initialWords as PickedWord[]}
                change={(ids) => editor.change("wordIds", ids)}
              />
            )}
            {kind === "quiz" && editor.values.quizType === "custom" && (
              <QuizQuestionsEditor
                questions={editor.values.questions as QuizQuestion[]}
                change={(questions) => editor.change("questions", questions)}
              />
            )}
            {kind === "grammarSection" && (
              <TheoryEditor
                blocks={editor.values.theoryContent as TheoryBlock[]}
                change={(blocks) => editor.change("theoryContent", blocks)}
              />
            )}
            {kind === "grammarQuestion" && parentId && (
              <GrammarQuestionEditor
                stageId={parentId}
                values={editor.values}
                change={editor.change}
                patch={editor.patch}
              />
            )}
          </div>
          {preview && <ContentPreview kind={kind} values={editor.values} />}
        </fieldset>
        {editor.error && (
          <p role="alert" className={common.error}>
            {editor.error}
          </p>
        )}
        <footer className={common.formFooter}>
          <button
            type="button"
            className={common.outline}
            disabled={editor.pending}
            onClick={close}
          >
            Hủy
          </button>
          <Button type="submit" pending={editor.pending}>
            Lưu{" "}
            {editor.values.status === "published" ? "và xuất bản" : "nội dung"}
          </Button>
        </footer>
      </form>
    </Drawer>
  );
}
export function ContentEditor({
  kind,
  path,
  id,
  onSaved,
  onClose,
  parentId,
}: {
  kind: ContentKind;
  path: string;
  id?: string;
  onSaved: (record: ContentRecord) => void;
  onClose: () => void;
  parentId?: string;
}) {
  const detail = useContentDetail(kind, path, id);
  if (id && !detail.data)
    return (
      <Drawer
        title={`Tải ${contentLabels[kind].toLowerCase()}`}
        onClose={onClose}
      >
        <ListState
          loading={detail.loading}
          error={detail.error}
          empty={false}
          retry={detail.retry}
        />
      </Drawer>
    );
  return (
    <ContentEditorForm
      key={id ?? "new"}
      kind={kind}
      path={path}
      record={detail.data}
      onSaved={onSaved}
      onClose={onClose}
      parentId={parentId}
    />
  );
}
