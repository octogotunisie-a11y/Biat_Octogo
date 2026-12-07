"use client";

import { useEffect, useState } from "react";
import { Download, Eye, FolderPlus, FolderOpen, LayoutGrid, Library, List, Pencil, Trash2, Upload } from "lucide-react";
import { api, fileUrl } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { CATEGORY_LABELS, CATEGORY_VALUES, EXTRACTION_META, fmtBytes, fmtDate } from "@/shared/format";
import { Badge, Btn, Card, ConfirmModal, Empty, Field, fileKind, Loading, Modal, PageHeader, SearchBox, Segmented, StatusBadge, useDebounced, useToast, Notice } from "@/components/ui";
import { UploadDialog } from "@/components/upload-dialog";
import { DocumentPreview } from "@/components/document-preview";
import { cx } from "@/components/ui";

type Doc = {
  id: string;
  name: string;
  originalName: string;
  extension: string;
  sizeBytes: number;
  category: string;
  description: string | null;
  folderId: string | null;
  folderName: string | null;
  extractionStatus: string;
  extractionError: string | null;
  createdAt: string;
};
type Folder = { id: string; name: string; count: number };

export default function DocumentsPage() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 300);
  const [category, setCategory] = useState("");
  const [folderId, setFolderId] = useState("");
  const [readableOnly, setReadableOnly] = useState(false);
  const [view, setView] = useState<"table" | "grid">("table");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [folderOpen, setFolderOpen] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Doc | null>(null);
  const [deleting, setDeleting] = useState<Doc | null>(null);
  const [busy, setBusy] = useState(false);

  const params = new URLSearchParams();
  if (dq) params.set("q", dq);
  if (category) params.set("category", category);
  if (folderId) params.set("folderId", folderId);
  if (readableOnly) params.set("readable", "1");
  const list = useApi<{ documents: Doc[] }>(`/documents${params.toString() ? `?${params}` : ""}`);
  const all = useApi<{ documents: Doc[] }>("/documents");
  const folders = useApi<{ folders: Folder[] }>("/document-folders");

  useEffect(() => {
    if (window.location.search.includes("upload=1")) setUploadOpen(true);
  }, []);

  const countByCategory = (c: string) => (all.data?.documents ?? []).filter((d) => d.category === c).length;
  const docs = list.data?.documents ?? [];

  const doDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.del(`/documents/${deleting.id}`);
      toast.success("Document supprimé.");
      setDeleting(null);
      list.reload();
      all.reload();
      folders.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`
        .doc-layout { display: grid; grid-template-columns: 270px minmax(0, 1fr); gap: 18px; align-items: start; }
        .doc-side-item { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 10px; border-radius: 11px; border: 0; background: transparent; color: var(--ink-2); font-size: 13.5px; cursor: pointer; text-align: left; transition: background .15s, color .15s; }
        .doc-side-item:hover { background: var(--line-2); }
        .doc-side-item.active { background: #eef2fa; color: var(--navy); font-weight: 650; box-shadow: inset 3px 0 0 var(--orange); }
        .doc-side-item .n { margin-left: auto; font-size: 11.5px; color: var(--muted); background: #fff; border: 1px solid var(--line); border-radius: 999px; padding: 1px 8px; font-variant-numeric: tabular-nums; }
        .doc-row { cursor: pointer; }
        .doc-actions { display: flex; gap: 6px; justify-content: flex-end; }
        @media (max-width: 1180px) { .doc-layout { grid-template-columns: 1fr; } }
      `}</style>

      <PageHeader
        eyebrow="Gestion documentaire"
        title="Bibliothèque documentaire"
        subtitle="Importez, classez et réutilisez vos documents. Chaque fichier importé est disponible comme source dans la génération de programme, sans réimportation."
        actions={
          <>
            <Btn variant="secondary" icon={FolderPlus} onClick={() => setFolderOpen(true)}>Dossiers</Btn>
            <Btn variant="primary" icon={Upload} onClick={() => setUploadOpen(true)}>Importer des documents</Btn>
          </>
        }
      />

      <div className="doc-layout">
        <Card pad={false}>
          <div style={{ padding: 14 }}>
            <div className="small-muted" style={{ fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", fontSize: 10.5, padding: "4px 6px 8px" }}>Catégories</div>
            <button className={cx("doc-side-item", category === "" && "active")} onClick={() => setCategory("")}>
              <Library size={16} /> Tous les documents
              <span className="n">{all.data?.documents.length ?? 0}</span>
            </button>
            {CATEGORY_VALUES.map((c) => (
              <button key={c} className={cx("doc-side-item", category === c && "active")} onClick={() => setCategory(c)}>
                <FolderOpen size={16} /> {CATEGORY_LABELS[c]}
                <span className="n">{countByCategory(c)}</span>
              </button>
            ))}
          </div>
          <div className="divider" style={{ margin: 0 }} />
          <div style={{ padding: 14 }}>
            <div className="row-between" style={{ padding: "4px 6px 8px" }}>
              <span className="small-muted" style={{ fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", fontSize: 10.5 }}>Dossiers</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setFolderOpen(true)}>Gérer</button>
            </div>
            <button className={cx("doc-side-item", folderId === "" && "active")} onClick={() => setFolderId("")}>
              <Library size={16} /> Tous
            </button>
            <button className={cx("doc-side-item", folderId === "none" && "active")} onClick={() => setFolderId("none")}>
              <FolderOpen size={16} /> Non classés
            </button>
            {(folders.data?.folders ?? []).map((f) => (
              <button key={f.id} className={cx("doc-side-item", folderId === f.id && "active")} onClick={() => setFolderId(f.id)}>
                <FolderOpen size={16} /> <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
                <span className="n">{f.count}</span>
              </button>
            ))}
          </div>
        </Card>

        <div className="stack" style={{ gap: 14, minWidth: 0 }}>
          <Card pad={false}>
            <div className="toolbar" style={{ padding: 16, marginBottom: 0 }}>
              <SearchBox value={q} onChange={setQ} placeholder="Rechercher dans les noms, descriptions et contenus…" />
              <label className="check" style={{ marginLeft: 4 }}>
                <input type="checkbox" checked={readableOnly} onChange={(e) => setReadableOnly(e.target.checked)} />
                Contenu lisible uniquement
              </label>
              <div style={{ marginLeft: "auto" }}>
                <Segmented
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "table", label: "Liste" },
                    { value: "grid", label: "Grille" },
                  ]}
                />
              </div>
            </div>

            {list.loading && !list.data ? (
              <Loading label="Chargement de la bibliothèque…" />
            ) : list.error ? (
              <div style={{ padding: 16 }}><Notice tone="danger">{list.error}</Notice></div>
            ) : docs.length === 0 ? (
              <div style={{ padding: 16 }}>
                <Empty
                  icon={Library}
                  title={q || category || folderId || readableOnly ? "Aucun document ne correspond aux filtres" : "Votre bibliothèque est vide"}
                  text="Importez vos programmes, supports et présentations. Ils seront disponibles immédiatement pour la génération de programme."
                  action={<Btn variant="primary" icon={Upload} onClick={() => setUploadOpen(true)}>Importer des documents</Btn>}
                />
              </div>
            ) : view === "table" ? (
              <div className="table-wrap" style={{ borderTop: "1px solid var(--line-2)" }}>
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Catégorie</th>
                      <th>Dossier</th>
                      <th>Taille</th>
                      <th>Lecture</th>
                      <th>Ajouté le</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {docs.map((d) => {
                      const k = fileKind(d.extension);
                      return (
                        <tr key={d.id} className="doc-row" onClick={() => setPreviewId(d.id)}>
                          <td>
                            <div className="avatar-row">
                              <div className={`file-ico ${k.cls}`}>{k.label}</div>
                              <div style={{ minWidth: 0 }}>
                                <div className="strong" style={{ maxWidth: 340, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</div>
                                <div className="cell-sub" style={{ maxWidth: 340, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                  {d.description || d.originalName}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td><Badge tone="primary">{CATEGORY_LABELS[d.category] ?? d.category}</Badge></td>
                          <td>{d.folderName ?? <span className="small-muted">—</span>}</td>
                          <td className="mono">{fmtBytes(d.sizeBytes)}</td>
                          <td title={d.extractionError ?? undefined}><StatusBadge map={EXTRACTION_META} value={d.extractionStatus} /></td>
                          <td className="mono">{fmtDate(d.createdAt)}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="doc-actions">
                              <button className="btn btn-secondary btn-sm btn-icon" title="Aperçu" aria-label="Aperçu" onClick={() => setPreviewId(d.id)}><Eye size={14} /></button>
                              <a className="btn btn-secondary btn-sm btn-icon" title="Télécharger" aria-label="Télécharger" href={fileUrl(d.id, true)}><Download size={14} /></a>
                              <button className="btn btn-secondary btn-sm btn-icon" title="Renommer / classer" aria-label="Modifier" onClick={() => setEditing(d)}><Pencil size={14} /></button>
                              <button className="btn btn-danger btn-sm btn-icon" title="Supprimer" aria-label="Supprimer" onClick={() => setDeleting(d)}><Trash2 size={14} /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="doc-grid" style={{ padding: 16 }}>
                {docs.map((d) => {
                  const k = fileKind(d.extension);
                  return (
                    <Card key={d.id} hover className="doc-card" pad={false} style={{ padding: 16 }}>
                      <div onClick={() => setPreviewId(d.id)} style={{ display: "flex", flexDirection: "column", gap: 12, cursor: "pointer" }}>
                        <div className="row-between">
                          <div className={`file-ico ${k.cls}`} style={{ width: 46, height: 46 }}>{k.label}</div>
                          <StatusBadge map={EXTRACTION_META} value={d.extractionStatus} />
                        </div>
                        <div className="doc-name">{d.name}</div>
                        <div className="small-muted">{CATEGORY_LABELS[d.category]} · {fmtBytes(d.sizeBytes)}</div>
                      </div>
                      <div className="row" style={{ marginTop: 12, gap: 6 }}>
                        <button className="btn btn-secondary btn-sm btn-icon" aria-label="Modifier" onClick={() => setEditing(d)}><Pencil size={13} /></button>
                        <a className="btn btn-secondary btn-sm btn-icon" aria-label="Télécharger" href={fileUrl(d.id, true)}><Download size={13} /></a>
                        <button className="btn btn-danger btn-sm btn-icon" aria-label="Supprimer" onClick={() => setDeleting(d)}><Trash2 size={13} /></button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      <UploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        initialFolderId={folderId && folderId !== "none" ? folderId : ""}
        onDone={() => {
          list.reload();
          all.reload();
          folders.reload();
        }}
      />
      <DocumentPreview id={previewId} onClose={() => setPreviewId(null)} />
      <DocEditModal
        doc={editing}
        folders={folders.data?.folders ?? []}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          list.reload();
          all.reload();
          folders.reload();
        }}
      />
      <ConfirmModal
        open={!!deleting}
        danger
        loading={busy}
        title="Supprimer ce document ?"
        confirmLabel="Supprimer définitivement"
        message={
          <>
            Le fichier <strong>{deleting?.name}</strong> sera supprimé de la bibliothèque et du stockage. Les programmes qui l'utilisaient comme source ne seront plus liés à ce document.
          </>
        }
        onConfirm={doDelete}
        onCancel={() => setDeleting(null)}
      />
      <FolderModal
        open={folderOpen}
        folders={folders.data?.folders ?? []}
        onClose={() => setFolderOpen(false)}
        onChanged={() => {
          folders.reload();
          list.reload();
        }}
      />
    </div>
  );
}

function DocEditModal({
  doc,
  folders,
  onClose,
  onSaved,
}: {
  doc: Doc | null;
  folders: Folder[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", category: "autres", folderId: "", description: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (doc) setForm({ name: doc.name, category: doc.category, folderId: doc.folderId ?? "", description: doc.description ?? "" });
  }, [doc]);

  const save = async () => {
    if (!doc) return;
    setSaving(true);
    try {
      await api.patch(`/documents/${doc.id}`, { name: form.name, category: form.category, folderId: form.folderId || null, description: form.description || null });
      toast.success("Document mis à jour.");
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!doc}
      onClose={onClose}
      title="Renommer et classer"
      subtitle={doc?.originalName}
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>Annuler</Btn>
          <Btn variant="primary" loading={saving} onClick={save} disabled={!form.name.trim()}>Enregistrer</Btn>
        </>
      }
    >
      <Field label="Nom du document" required>
        <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <div className="form-grid">
        <Field label="Catégorie" required>
          <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORY_VALUES.map((c) => (
              <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
            ))}
          </select>
        </Field>
        <Field label="Dossier">
          <select className="select" value={form.folderId} onChange={(e) => setForm({ ...form, folderId: e.target.value })}>
            <option value="">Sans dossier</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Description">
        <textarea className="textarea" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>
    </Modal>
  );
}

function FolderModal({
  open,
  folders,
  onClose,
  onChanged,
}: {
  open: boolean;
  folders: Folder[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await api.post("/document-folders", { name: name.trim() });
      setName("");
      toast.success("Dossier créé.");
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rename = async (id: string) => {
    if (!editName.trim()) return;
    try {
      await api.patch(`/document-folders/${id}`, { name: editName.trim() });
      setEditingId(null);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Supprimer ce dossier ? Les documents restent dans la bibliothèque (non classés).")) return;
    try {
      await api.del(`/document-folders/${id}`);
      toast.success("Dossier supprimé.");
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Dossiers de la bibliothèque" subtitle="Organisez vos documents par dossier." width={560}>
      <div className="row" style={{ marginBottom: 16 }}>
        <input className="input" style={{ flex: 1 }} placeholder="Nom du nouveau dossier" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} />
        <Btn variant="primary" icon={FolderPlus} loading={busy} onClick={create} disabled={!name.trim()}>Créer</Btn>
      </div>
      {folders.length === 0 && <p className="small-muted">Aucun dossier. Créez-en un pour classer vos fichiers.</p>}
      <div className="stack" style={{ gap: 8 }}>
        {folders.map((f) => (
          <div key={f.id} className="file-row" style={{ padding: "10px 12px" }}>
            <FolderOpen size={18} color="#1b3a6b" />
            {editingId === f.id ? (
              <input className="input" style={{ flex: 1 }} value={editName} onChange={(e) => setEditName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && rename(f.id)} autoFocus />
            ) : (
              <div style={{ flex: 1, fontWeight: 600 }}>{f.name} <span className="small-muted">· {f.count} document(s)</span></div>
            )}
            {editingId === f.id ? (
              <button className="btn btn-primary btn-sm" onClick={() => rename(f.id)}>OK</button>
            ) : (
              <button className="btn btn-secondary btn-sm btn-icon" aria-label="Renommer" onClick={() => { setEditingId(f.id); setEditName(f.name); }}><Pencil size={13} /></button>
            )}
            <button className="btn btn-danger btn-sm btn-icon" aria-label="Supprimer" onClick={() => remove(f.id)}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
    </Modal>
  );
}
