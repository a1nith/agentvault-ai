import { useState } from "react";
import { Download, FolderOpen, Pencil, Plus, Trash2 } from "lucide-react";
import type { ProjectWithStats } from "../types/vault";
import { api, ApiClientError } from "../lib/api";
import { formatTimestamp } from "../lib/format";

interface ProjectsViewProps {
  projects: ProjectWithStats[];
  activeProjectId: string | null;
  loading: boolean;
  configured: boolean;
  onSelectProject: (projectId: string) => void;
  onOpenVault: (projectId: string) => void;
  onProjectsChanged: (preferredActiveId?: string | null) => Promise<void>;
}

export function ProjectsView({
  projects,
  activeProjectId,
  loading,
  configured,
  onSelectProject,
  onOpenVault,
  onProjectsChanged,
}: ProjectsViewProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    if (name.trim().length < 2) {
      setFormError("Project name must be at least 2 characters.");
      return;
    }

    setCreating(true);
    try {
      const { project } = await api.createProject({
        name: name.trim(),
        description: description.trim(),
      });
      setName("");
      setDescription("");
      setSuccessMessage(
        `Created "${project.name}" with isolated Geniffy space "${project.spaceId}".`,
      );
      await onProjectsChanged(project.id);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to create project.",
      );
    } finally {
      setCreating(false);
    }
  }

  function startEdit(project: ProjectWithStats) {
    setEditingId(project.id);
    setEditName(project.name);
    setEditDescription(project.description);
    setFormError(null);
    setSuccessMessage(null);
  }

  async function handleSaveEdit(projectId: string) {
    if (editName.trim().length < 2) {
      setFormError("Project name must be at least 2 characters.");
      return;
    }
    setSavingEdit(true);
    setFormError(null);
    try {
      await api.updateProject(projectId, {
        name: editName.trim(),
        description: editDescription.trim(),
      });
      setEditingId(null);
      setSuccessMessage("Project details updated in Geniffy.");
      await onProjectsChanged(projectId);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update project.",
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(projectId: string) {
    setDeletingId(projectId);
    setFormError(null);
    setSuccessMessage(null);
    try {
      const res = await api.deleteProject(projectId);
      setConfirmDeleteId(null);
      setSuccessMessage(
        `Deleted project and erased isolated Geniffy space "${res.spaceId}".`,
      );
      const nextActive = activeProjectId === projectId ? null : activeProjectId;
      await onProjectsChanged(nextActive);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to delete project.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleExport(project: ProjectWithStats) {
    setExportingId(project.id);
    setFormError(null);
    try {
      const data = await api.exportProject(project.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project.spaceId}-export.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccessMessage(`Exported Geniffy memory space "${project.spaceId}".`);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to export project space.",
      );
    } finally {
      setExportingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-[28px]">
          My projects
        </h1>
        <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#94A3B8]">
          Each project gets its own isolated Geniffy memory space so context, bug fixes, and architectural decisions never leak across repositories.
        </p>
      </div>

      {/* Create project form */}
      <form
        onSubmit={handleCreate}
        className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6"
      >
        <h2 className="text-[15.5px] font-semibold text-[#F1F5F9]">
          Create a project
        </h2>
        <p className="mt-1 text-[13px] text-[#94A3B8]">
          Project metadata is persisted inside Geniffy so your project list survives refreshes and server restarts.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label
              htmlFor="project-name-input"
              className="mb-1.5 block text-[12.5px] font-medium text-[#CBD5E1]"
            >
              Project name
            </label>
            <input
              id="project-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Checkout Service"
              disabled={!configured || creating}
              className="w-full rounded-md border border-[#1F2B42] bg-[#090D16] px-3.5 py-2 text-[14px] text-[#F1F5F9] placeholder-[#64748B] transition-colors hover:border-[#2C3C5A] focus:border-[#4E8DF5] focus:outline-none disabled:opacity-50"
            />
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="project-desc-input"
              className="mb-1.5 block text-[12.5px] font-medium text-[#CBD5E1]"
            >
              Description
            </label>
            <input
              id="project-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of the repository, stack, or agent goal"
              disabled={!configured || creating}
              className="w-full rounded-md border border-[#1F2B42] bg-[#090D16] px-3.5 py-2 text-[14px] text-[#F1F5F9] placeholder-[#64748B] transition-colors hover:border-[#2C3C5A] focus:border-[#4E8DF5] focus:outline-none disabled:opacity-50"
            />
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={!configured || creating}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#7C6AF6] px-4 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-[#6D5CE7] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {creating ? "Creating..." : "Create"}
            </button>
          </div>
        </div>

        {formError && (
          <p className="mt-4 text-[13px] text-rose-400" role="alert">
            {formError}
          </p>
        )}
        {successMessage && (
          <p className="mt-4 text-[13px] text-emerald-400" role="status">
            {successMessage}
          </p>
        )}
      </form>

      {/* Projects list */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#F1F5F9]">
            All projects
          </h2>
          <span className="font-mono text-[12.5px] tabular-nums text-[#7C8EA6]">
            {projects.length} {projects.length === 1 ? "project" : "projects"}
          </span>
        </div>

        <div className="overflow-hidden rounded-lg border border-[#1F2B42] bg-[#101726]">
          {loading && projects.length === 0 ? (
            <div className="divide-y divide-[#1F2B42]">
              {[0, 1].map((i) => (
                <div key={i} className="h-24 animate-pulse bg-[#101726]" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[14.5px] font-medium text-[#F1F5F9]">
                No projects yet
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-[13px] text-[#94A3B8]">
                Use the form above to create a project and begin storing persistent coding memories.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#1F2B42]">
              {projects.map((project) => {
                const isActive = project.id === activeProjectId;
                const isEditing = editingId === project.id;
                const isConfirmingDelete = confirmDeleteId === project.id;

                return (
                  <li key={project.id} className="p-5 transition-colors hover:bg-[#151E30]/60">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full rounded-md border border-[#2C3C5A] bg-[#090D16] px-3 py-2 text-[14px] text-[#F1F5F9]"
                          />
                          <input
                            type="text"
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            placeholder="Description"
                            className="w-full rounded-md border border-[#2C3C5A] bg-[#090D16] px-3 py-2 text-[14px] text-[#F1F5F9]"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(project.id)}
                            disabled={savingEdit}
                            className="rounded-md bg-[#7C6AF6] px-3.5 py-1.5 text-[13px] font-medium text-white hover:bg-[#6D5CE7] disabled:opacity-50"
                          >
                            {savingEdit ? "Saving..." : "Save changes"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-md border border-[#2C3C5A] px-3.5 py-1.5 text-[13px] font-medium text-[#CBD5E1] hover:bg-[#151E30]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <h3 className="text-[15.5px] font-semibold text-[#F1F5F9]">
                              {project.name}
                            </h3>
                            {isActive && (
                              <span className="text-[12px] font-medium text-[#9C8FFB]">
                                Active workspace
                              </span>
                            )}
                          </div>
                          <p className="text-[13.5px] text-[#94A3B8]">
                            {project.description || "No description provided."}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[12px] text-[#7C8EA6]">
                            <span className="font-mono text-[#94A3B8]">
                              {project.spaceId}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {project.sourceCount} saved
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {project.memoryCount} facts
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Created {formatTimestamp(project.createdAt)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isConfirmingDelete ? (
                            <>
                              <span className="mr-1 text-[12.5px] text-rose-300">
                                Erase space permanently?
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDelete(project.id)}
                                disabled={deletingId === project.id}
                                className="rounded-md bg-rose-600 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-rose-500 disabled:opacity-50 whitespace-nowrap"
                              >
                                {deletingId === project.id ? "Deleting..." : "Confirm delete"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-md border border-[#2C3C5A] px-3 py-1.5 text-[12.5px] font-medium text-[#CBD5E1] hover:bg-[#151E30] whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              {!isActive && (
                                <button
                                  type="button"
                                  onClick={() => onSelectProject(project.id)}
                                  className="rounded-md border border-[#2C3C5A] bg-[#090D16] px-3 py-1.5 text-[12.5px] font-medium text-[#CBD5E1] hover:bg-[#192438] whitespace-nowrap"
                                >
                                  Set active
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenVault(project.id)}
                                className="inline-flex items-center gap-1.5 rounded-md bg-[#7C6AF6]/15 px-3 py-1.5 text-[12.5px] font-medium text-[#C4B5FD] hover:bg-[#7C6AF6]/25 whitespace-nowrap"
                              >
                                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                Open vault
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExport(project)}
                                disabled={exportingId === project.id}
                                title="Export Geniffy space JSON"
                                className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2B42] px-2.5 py-1.5 text-[12.5px] text-[#94A3B8] hover:border-[#2C3C5A] hover:text-[#F1F5F9] disabled:opacity-50"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEdit(project)}
                                title="Edit project"
                                className="inline-flex items-center rounded-md border border-[#1F2B42] px-2.5 py-1.5 text-[#94A3B8] hover:border-[#2C3C5A] hover:text-[#F1F5F9]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(project.id)}
                                title="Delete project and forget Geniffy space"
                                className="inline-flex items-center rounded-md border border-[#1F2B42] px-2.5 py-1.5 text-[#94A3B8] hover:border-rose-500/40 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
