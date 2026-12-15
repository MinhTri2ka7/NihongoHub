"use client";
import { useState } from "react";
import { useAdminList } from "../hooks/use-admin-list";
import { libraryWordSchema } from "../schemas/learning.schema";
import type { PickedWord } from "../schemas/learning.schema";
import { ListState, Pagination } from "./admin-common";
import styles from "../learning.module.css";

export function WordPicker({
  ids,
  initialWords,
  change,
}: {
  ids: string[];
  initialWords: PickedWord[];
  change: (ids: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [known, setKnown] = useState<Record<string, PickedWord>>(() =>
    Object.fromEntries(initialWords.map((w) => [w.id, w])),
  );
  const list = useAdminList("/admin/vocabulary/words", libraryWordSchema, {
    search,
    page,
    pageSize: 10,
  });
  function toggle(word: PickedWord) {
    if (ids.includes(word.id)) change(ids.filter((id) => id !== word.id));
    else if (ids.length < 1000) {
      setKnown((old) => ({ ...old, [word.id]: word }));
      change([...ids, word.id]);
    }
  }
  function move(index: number, delta: number) {
    const copy = [...ids];
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [copy[index], copy[target]] = [copy[target], copy[index]];
    change(copy);
  }
  return (
    <section className={styles.subsection}>
      <h3>
        Chọn từ <span>{ids.length} từ</span>
      </h3>
      <p className={styles.hint}>
        Dùng từ trong kho chung. Thứ tự bên dưới là thứ tự xuất hiện trong bài.
      </p>
      {ids.length > 0 && (
        <ol className={styles.selectedWords}>
          {ids.map((id, index) => (
            <li key={id}>
              <span>
                <strong>{known[id]?.word ?? id}</strong>
                <small>
                  {known[id]?.reading} · {known[id]?.meaning}
                </small>
              </span>
              <div>
                <button
                  type="button"
                  aria-label={`Đưa từ ${index + 1} lên`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Đưa từ ${index + 1} xuống`}
                  disabled={index === ids.length - 1}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  aria-label={`Bỏ ${known[id]?.word ?? "từ"}`}
                  onClick={() => change(ids.filter((value) => value !== id))}
                >
                  ×
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <input
        type="search"
        aria-label="Tìm từ trong kho chung"
        placeholder="Tìm từ, cách đọc hoặc nghĩa…"
        maxLength={100}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      <ListState
        loading={list.loading}
        error={list.error}
        empty={!list.data?.items.length}
        retry={list.reload}
      />
      {!list.loading && !list.error && list.data && (
        <>
          <div className={styles.wordChoices}>
            {list.data.items.map((word) => (
              <label key={word.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(word.id)}
                  onChange={() => toggle(word)}
                  disabled={!ids.includes(word.id) && ids.length >= 1000}
                />
                <span>
                  <strong>{word.word}</strong>
                  <small>
                    {word.reading} · {word.meaning}
                  </small>
                </span>
              </label>
            ))}
          </div>
          <Pagination
            page={page}
            pageSize={10}
            total={list.data.total}
            onChange={setPage}
          />
        </>
      )}
    </section>
  );
}
