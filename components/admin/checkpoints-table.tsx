"use client";

import { FormEvent, useState } from "react";
import { ConfirmModal } from "@/components/confirm-modal";
import type { Checkpoint } from "@/lib/firebase/checkpoints";
import type { Dictionary } from "@/lib/i18n/get-dictionary";

function isValidGps(value: string) {
  const text = value.trim();
  return !text || /^https?:\/\//i.test(text);
}

export function CheckpointsTable({
  initialCheckpoints,
  dict,
}: {
  initialCheckpoints: Checkpoint[];
  dict: Dictionary["forms"];
}) {
  const [checkpoints, setCheckpoints] = useState(initialCheckpoints);
  const [draft, setDraft] = useState({ name: "", gpsUrl: "", price: "" });
  const [adding, setAdding] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Checkpoint | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  function setCheckpoint(id: string, patch: Partial<Checkpoint>) {
    setCheckpoints((current) => current.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  function validate(name: string, gpsUrl: string) {
    if (!name.trim()) return dict.checkpointNameRequired;
    if (!isValidGps(gpsUrl)) return dict.checkpointGpsInvalid;
    return "";
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validate(draft.name, draft.gpsUrl);
    if (problem) return setError(problem);
    setAdding(true);
    setError("");
    const response = await fetch("/api/admin/checkpoints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: draft.name,
        gpsUrl: draft.gpsUrl,
        price: Number(draft.price) || 0,
      }),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.id) {
      setCheckpoints((current) =>
        [...current, result as Checkpoint].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setDraft({ name: "", gpsUrl: "", price: "" });
    } else {
      setError(result?.error ?? dict.checkpointSaveError);
    }
    setAdding(false);
  }

  async function save(checkpoint: Checkpoint) {
    const problem = validate(checkpoint.name, checkpoint.gpsUrl);
    if (problem) return setError(problem);
    setSavingId(checkpoint.id);
    setError("");
    const response = await fetch("/api/admin/checkpoints", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        checkpointId: checkpoint.id,
        name: checkpoint.name,
        gpsUrl: checkpoint.gpsUrl,
        price: checkpoint.price,
        active: checkpoint.active,
      }),
    });
    if (!response.ok)
      setError((await response.json().catch(() => null))?.error ?? dict.checkpointSaveError);
    setSavingId(null);
  }

  async function remove() {
    if (!toDelete) return;
    setDeleting(true);
    setError("");
    const response = await fetch("/api/admin/checkpoints", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checkpointId: toDelete.id }),
    });
    if (response.ok) {
      setCheckpoints((current) => current.filter((c) => c.id !== toDelete.id));
    } else {
      setError((await response.json().catch(() => null))?.error ?? dict.checkpointDeleteError);
    }
    setDeleting(false);
    setToDelete(null);
  }

  return (
    <section className="ad-card" style={{ marginBottom: 24 }}>
      <div className="ad-card-head">
        <div>
          <h2>{dict.checkpointsTitle}</h2>
          <p>{dict.checkpointsSub}</p>
        </div>
      </div>

      <form
        onSubmit={add}
        style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end", padding: "0 20px 16px" }}
      >
        <label style={{ display: "grid", gap: 6, flex: "2 1 200px" }}>
          <span>{dict.checkpointName}</span>
          <input
            className="ad-input"
            value={draft.name}
            placeholder={dict.checkpointNamePlaceholder}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            required
          />
        </label>
        <label style={{ display: "grid", gap: 6, flex: "2 1 200px" }}>
          <span>{dict.gpsLink}</span>
          <input
            className="ad-input"
            type="url"
            value={draft.gpsUrl}
            placeholder={dict.gpsLinkPlaceholder}
            onChange={(e) => setDraft({ ...draft, gpsUrl: e.target.value })}
          />
        </label>
        <label style={{ display: "grid", gap: 6, flex: "1 1 120px" }}>
          <span>{dict.checkpointPrice}</span>
          <input
            className="ad-input"
            type="number"
            min="0"
            value={draft.price}
            placeholder="0"
            onChange={(e) => setDraft({ ...draft, price: e.target.value })}
          />
        </label>
        <button type="submit" className="ad-btn ad-btn--primary" disabled={adding}>
          {adding ? dict.adding : dict.addCheckpoint}
        </button>
      </form>

      {error && <p className="form-error" style={{ padding: "0 20px" }}>{error}</p>}

      {checkpoints.length === 0 ? (
        <p className="ad-empty">{dict.noCheckpoints}</p>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>{dict.checkpointName}</th>
                <th>{dict.gpsLink}</th>
                <th>{dict.checkpointPrice}</th>
                <th>{dict.activeCol}</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {checkpoints.map((checkpoint) => (
                <tr key={checkpoint.id}>
                  <td>
                    <input
                      className="ad-input"
                      style={{ minWidth: 160 }}
                      value={checkpoint.name}
                      onChange={(e) => setCheckpoint(checkpoint.id, { name: e.target.value })}
                    />
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input
                        className="ad-input"
                        style={{ minWidth: 180 }}
                        type="url"
                        value={checkpoint.gpsUrl}
                        placeholder={dict.gpsLinkPlaceholder}
                        onChange={(e) => setCheckpoint(checkpoint.id, { gpsUrl: e.target.value })}
                      />
                      {checkpoint.gpsUrl && isValidGps(checkpoint.gpsUrl) ? (
                        <a href={checkpoint.gpsUrl} target="_blank" rel="noopener noreferrer" className="ad-link-btn">
                          {dict.openMap}
                        </a>
                      ) : null}
                    </div>
                  </td>
                  <td>
                    <input
                      className="ad-input"
                      style={{ width: 110 }}
                      type="number"
                      min="0"
                      value={checkpoint.price}
                      onChange={(e) => setCheckpoint(checkpoint.id, { price: Number(e.target.value) })}
                    />
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      checked={checkpoint.active}
                      onChange={(e) => setCheckpoint(checkpoint.id, { active: e.target.checked })}
                    />
                  </td>
                  <td style={{ textAlign: "end", whiteSpace: "nowrap" }}>
                    <button
                      type="button"
                      className="ad-link-btn"
                      disabled={savingId === checkpoint.id}
                      onClick={() => void save(checkpoint)}
                    >
                      {savingId === checkpoint.id ? dict.saving : dict.save}
                    </button>{" "}
                    <button
                      type="button"
                      className="ad-link-btn"
                      style={{ color: "var(--ad-danger-ink, #8a2a20)" }}
                      onClick={() => setToDelete(checkpoint)}
                    >
                      {dict.delete}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={toDelete !== null}
        title={dict.deleteCheckpointConfirm}
        message={toDelete?.name ?? ""}
        confirmLabel={deleting ? dict.deleting : dict.delete}
        onConfirm={() => void remove()}
        onCancel={() => setToDelete(null)}
        dict={dict}
      />
    </section>
  );
}
