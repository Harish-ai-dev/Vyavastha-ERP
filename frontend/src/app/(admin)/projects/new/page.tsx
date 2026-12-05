"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FolderCheck, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/api/client";
import { DataPageHeader } from "@/components/DataPageHeader";

export default function NewProjectPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [projectName, setProjectName] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) {
      toast.error("Project name is required");
      return;
    }

    setSaving(true);
    try {
      await api.post("/projects", { project_name: projectName.trim() });
      toast.success("Project cost center created");
      router.push("/projects");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in pb-16 max-w-xl mx-auto">
      <DataPageHeader
        title="New Project"
        description="Create a cost center project for budgeting and work tracking"
        actions={
          <Link href="/projects" className="btn btn-secondary min-h-11 inline-flex items-center gap-2">
            <ArrowLeft className="size-4" /> Back
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <div className="space-y-1.5">
          <label htmlFor="project_name" className="form-label">Project / Cost Center Name *</label>
          <input
            id="project_name"
            required
            type="text"
            className="input-field min-h-11"
            placeholder="e.g. Plant Automation Upgrade Q4"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
          />
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
          <Link href="/projects" className="btn btn-secondary min-h-11 inline-flex items-center">
            Cancel
          </Link>
          <button type="submit" disabled={saving} className="btn btn-primary min-h-11 inline-flex items-center gap-2">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <FolderCheck className="size-4" />}
            <span>{saving ? "Creating…" : "Create Project"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
