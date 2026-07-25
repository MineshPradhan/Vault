"use client";

import { useMemo, useState, useTransition } from "react";
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from "motion/react";
import ItemCard from "./ItemCard";
import { createTopic, deleteTopic, renameTopic, createItem, signOut } from "@/app/actions";
import { bytes } from "@/lib/format";

const SPRING = { type: "spring", stiffness: 420, damping: 34 };

export default function Vault({ email, topics, items, files, loadError }) {
  const reduce = useReducedMotion();
  const [pending, startTransition] = useTransition();

  const [activeTopic, setActiveTopic] = useState("ALL");
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [newTopic, setNewTopic] = useState("");
  const [toast, setToast] = useState(null);

  function say(text, bad = false) {
    setToast({ text, bad, id: Date.now() });
    setTimeout(() => setToast(null), bad ? 5000 : 2600);
  }

  function run(fn, okMsg) {
    startTransition(async () => {
      const res = await fn();
      if (res && res.ok === false) say(res.error, true);
      else if (okMsg) say(okMsg);
    });
  }

  const current = topics.find((t) => t.id === activeTopic) || null;

  const visible = useMemo(() => {
    let list = activeTopic === "ALL" ? items : items.filter((i) => i.topic_id === activeTopic);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((i) => {
        const own = files.filter((f) => f.item_id === i.id).map((f) => f.name).join(" ");
        return `${i.title} ${i.note || ""} ${own}`.toLowerCase().includes(q);
      });
    }
    return list;
  }, [items, files, activeTopic, query]);

  const tabs = [
    { id: "ALL", name: "All items", n: items.length },
    ...topics.map((t) => ({ id: t.id, name: t.name, n: items.filter((i) => i.topic_id === t.id).length })),
  ];

  const totalSize = files.reduce((a, f) => a + (Number(f.size) || 0), 0);

  return (
    <>
      <AnimatePresence>
        {pending && (
          <motion.div
            className="pending"
            initial={{ width: "0%", opacity: 1 }}
            animate={{ width: "80%" }}
            exit={{ width: "100%", opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      <header className="topbar">
        <div className="brand">
          <strong>Vault</strong>
          <span>Topics &amp; files</span>
        </div>
        <div className="search">
          <input
            className="field" type="search" aria-label="Search"
            placeholder="Search items and files"
            value={query} onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <span className="who">{email}</span>
        <form action={signOut}>
          <button className="btn btnGhost btnSm" type="submit">Sign out</button>
        </form>
      </header>

      <div className="layout">
        <aside className="rail">
          <div className="railHead">Topics</div>

          <LayoutGroup id="tabs">
            <nav className="tabs" aria-label="Topics">
              {tabs.map((t) => {
                const on = t.id === activeTopic;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`tab${on ? " tabOn" : ""}`}
                    aria-current={on ? "true" : "false"}
                    onClick={() => setActiveTopic(t.id)}
                  >
                    {on && (
                      <motion.span
                        className="tabPlate"
                        layoutId="tabPlate"
                        transition={reduce ? { duration: 0 } : SPRING}
                      />
                    )}
                    <span className="tabName">{t.name}</span>
                    <motion.span
                      className="tabCount"
                      key={`${t.id}-${t.n}`}
                      initial={reduce ? false : { scale: 1.5, opacity: 0.4 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={SPRING}
                    >
                      {t.n}
                    </motion.span>
                  </button>
                );
              })}
            </nav>
          </LayoutGroup>

          <form
            className="railForm"
            onSubmit={(e) => {
              e.preventDefault();
              const name = newTopic.trim();
              if (!name) return;
              setNewTopic("");
              run(() => createTopic(name), "Topic added.");
            }}
          >
            <input
              className="field" placeholder="New topic" maxLength={80} aria-label="New topic name"
              value={newTopic} onChange={(e) => setNewTopic(e.target.value)}
            />
            <motion.button className="btn btnSm" type="submit" whileTap={reduce ? undefined : { scale: 0.96 }}>
              Add
            </motion.button>
          </form>
        </aside>

        <main className="panel">
          <div className="panelHead">
            <motion.h2 key={current?.id || "ALL"} initial={reduce ? false : { opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }}>
              {current ? current.name : "All items"}
            </motion.h2>
            <span className="panelMeta">
              {visible.length} item{visible.length === 1 ? "" : "s"} · {files.length} file
              {files.length === 1 ? "" : "s"} · {bytes(totalSize)} stored
            </span>
            {current && (
              <>
                <button
                  className="btn btnQuiet btnSm"
                  onClick={() => {
                    const name = prompt("Rename topic", current.name);
                    if (name && name.trim() && name.trim() !== current.name) {
                      run(() => renameTopic(current.id, name), "Topic renamed.");
                    }
                  }}
                >
                  Rename
                </button>
                <button
                  className="btn btnQuiet btnSm btnDanger"
                  onClick={() => {
                    const kids = items.filter((i) => i.topic_id === current.id).length;
                    if (confirm(`Delete "${current.name}" and its ${kids} item(s)?`)) {
                      setActiveTopic("ALL");
                      run(() => deleteTopic(current.id), "Topic deleted.");
                    }
                  }}
                >
                  Delete topic
                </button>
              </>
            )}
          </div>

          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return say("Give the item a title.", true);
              const t = title, n = note;
              setTitle(""); setNote("");
              run(() => createItem(t, n, activeTopic), "Item added.");
            }}
          >
            <div className="stack">
              <input
                className="field" placeholder="What do you want to save?" maxLength={200}
                aria-label="Item title" value={title} onChange={(e) => setTitle(e.target.value)}
              />
              <div className="composerRow">
                <textarea
                  className="field" rows={1} placeholder="Note (optional)" aria-label="Note"
                  value={note} onChange={(e) => setNote(e.target.value)}
                />
                <motion.button className="btn" type="submit" whileTap={reduce ? undefined : { scale: 0.97 }}>
                  Add item
                </motion.button>
              </div>
            </div>
          </form>

          <div className="items">
            {loadError && (
              <div className="empty">
                <strong>Couldn&apos;t load your data</strong>
                <p>{loadError} — check that setup.sql ran successfully.</p>
              </div>
            )}

            <AnimatePresence mode="popLayout" initial={false}>
              {visible.map((item, idx) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  index={idx}
                  topic={topics.find((t) => t.id === item.topic_id) || null}
                  files={files.filter((f) => f.item_id === item.id)}
                  onMessage={say}
                  reduce={reduce}
                />
              ))}
            </AnimatePresence>

            {!loadError && visible.length === 0 && (
              <motion.div className="empty" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
                {query ? (
                  <>
                    <strong>Nothing matches “{query}”</strong>
                    <p>Try a shorter word, or clear the search.</p>
                  </>
                ) : items.length === 0 ? (
                  <>
                    <strong>Your vault is empty</strong>
                    <p>Add a topic on the left, then add your first item above.</p>
                  </>
                ) : (
                  <>
                    <strong>No items in this topic yet</strong>
                    <p>Add one using the box above.</p>
                  </>
                )}
              </motion.div>
            )}
          </div>
        </main>
      </div>

      <div className="toastWrap">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              className={`toast${toast.bad ? " toastBad" : ""}`}
              initial={{ opacity: 0, y: 30, x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={{ opacity: 0, y: 12, x: "-50%" }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
            >
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
