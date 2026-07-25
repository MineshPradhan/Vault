"use client";

import { useRef, useState, useTransition } from "react";
import { motion, AnimatePresence } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { deleteItem, deleteFile, registerFile, getFileUrl } from "@/app/actions";
import { bytes, ext, when } from "@/lib/format";

const BUCKET = "vault";

export default function ItemCard({ item, index, topic, files, onMessage, reduce }) {
  const picker = useRef(null);
  const [, startTransition] = useTransition();
  const [uploading, setUploading] = useState(null);

  async function upload(e) {
    const chosen = [...e.target.files];
    e.target.value = "";
    if (!chosen.length) return;

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return onMessage("Your session expired — sign in again.", true);

    let done = 0;
    for (const file of chosen) {
      setUploading(`Uploading ${file.name} (${done + 1} of ${chosen.length})`);

      const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
      const path = `${user.id}/${item.id}/${crypto.randomUUID()}-${safe}`;

      // Bytes go browser → Supabase directly, never through the Next server.
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, { contentType: file.type || "application/octet-stream" });

      if (error) {
        onMessage(`${file.name}: ${error.message}`, true);
        continue;
      }

      const res = await registerFile({
        itemId: item.id, name: file.name, path, size: file.size, mime: file.type || "",
      });
      if (res.ok === false) onMessage(res.error, true);
      else done++;
    }

    setUploading(null);
    if (done) onMessage(`${done} file${done > 1 ? "s" : ""} attached.`);
  }

  async function open(id) {
    const res = await getFileUrl(id);
    if (res.ok === false) return onMessage(res.error, true);
    window.open(res.url, "_blank", "noopener");
  }

  return (
    <motion.article
      className="item"
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? undefined : { opacity: 0, x: -24, height: 0, marginTop: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }}
      transition={{
        type: "spring", stiffness: 380, damping: 32,
        delay: reduce ? 0 : Math.min(index * 0.035, 0.28),
      }}
    >
      <div className="itemTop">
        <h3 className="itemTitle">{item.title}</h3>

        <motion.button
          className="btn btnGhost btnSm"
          whileTap={reduce ? undefined : { scale: 0.96 }}
          onClick={() => picker.current?.click()}
        >
          Attach files
        </motion.button>

        <button
          className="btn btnQuiet btnSm btnDanger"
          onClick={() => {
            if (confirm(`Delete this item and its ${files.length} file(s)?`)) {
              startTransition(async () => {
                const res = await deleteItem(item.id);
                if (res.ok === false) onMessage(res.error, true);
                else onMessage("Item deleted.");
              });
            }
          }}
        >
          Delete
        </button>

        <input ref={picker} type="file" multiple hidden onChange={upload} />
      </div>

      {item.note && <p className="itemNote">{item.note}</p>}

      <AnimatePresence>
        {uploading && (
          <motion.div
            className="uploading"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            {uploading}
          </motion.div>
        )}
      </AnimatePresence>

      {files.length > 0 && (
        <div className="files">
          <AnimatePresence initial={false} mode="popLayout">
            {files.map((f, i) => (
              <motion.div
                key={f.id}
                className="file"
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? undefined : { opacity: 0, x: 16, height: 0, marginTop: -5 }}
                transition={{ type: "spring", stiffness: 420, damping: 34, delay: reduce ? 0 : i * 0.03 }}
              >
                <span className="fileExt">{ext(f.name)}</span>
                <span className="fileName">{f.name}</span>
                <span className="fileSize">{bytes(f.size)}</span>
                <button className="btn btnQuiet btnSm" onClick={() => open(f.id)}>Open</button>
                <button
                  className="btn btnQuiet btnSm btnDanger"
                  aria-label={`Delete ${f.name}`}
                  onClick={() => {
                    if (confirm(`Delete "${f.name}"?`)) {
                      startTransition(async () => {
                        const res = await deleteFile(f.id);
                        if (res.ok === false) onMessage(res.error, true);
                        else onMessage("File deleted.");
                      });
                    }
                  }}
                >
                  ×
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <div className="itemRec">
        <span>{when(item.created_at)}</span>
        <span className={topic ? "chip" : "chip chipPlain"}>{topic ? topic.name : "Unfiled"}</span>
        <span>{files.length ? `${files.length} file${files.length > 1 ? "s" : ""}` : "no files"}</span>
      </div>
    </motion.article>
  );
}
