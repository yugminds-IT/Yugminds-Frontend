"use client";

import { useEffect, useState } from "react";
import { academy, type TutorProfile } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, Panel } from "@/components/academy/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function TutorProfilePage() {
  const [p, setP] = useState<TutorProfile | null>(null);
  const [msg, setMsg] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    academy.tutor.me().then(setP).catch((e) => setMsg(errorText(e)));
  }, []);

  const upload = async (file?: File) => {
    if (!file || !p) return;
    setMsg("");
    setUploading(true);
    try {
      const { url } = await academy.tutor.upload(file);
      setP({ ...p, photoUrl: url });
    } catch (err) {
      setMsg(errorText(err));
    } finally {
      setUploading(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!p) return;
    setMsg("");
    try {
      await academy.tutor.updateMe({
        headline: p.headline ?? undefined,
        bio: p.bio ?? undefined,
        subjects: p.subjects,
        photoUrl: p.photoUrl || undefined,
        defaultMeetingLink: p.defaultMeetingLink?.trim() ?? undefined, // "" removes the link
      });
      setMsg("Saved");
    } catch (err) {
      setMsg(errorText(err));
    }
  };

  return (
    <DashboardPage title="Public profile" subtitle="This is what learners see on your tutor page.">
      {msg && !p && <p className="ac-d-note" data-tone="error">{msg}</p>}
      {p && (
        <Panel>
          <form onSubmit={save} className="space-y-4">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.photoUrl ? <img src={p.photoUrl} alt="" className="h-20 w-20 rounded-full object-cover" /> : <div className="h-20 w-20 rounded-full bg-slate-100" />}
              <div className="space-y-1.5">
                <Label htmlFor="photo">Photo</Label>
                <Input id="photo" type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={(e) => upload(e.target.files?.[0])} />
                <p className="text-xs text-muted-foreground">{uploading ? "Uploading…" : "PNG, JPEG or WebP, up to 5 MB. Save to publish it."}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="headline">Headline</Label>
              <Input id="headline" value={p.headline ?? ""} onChange={(e) => setP({ ...p, headline: e.target.value })} placeholder="Robotics and Python tutor, 5 years teaching" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bio">About you</Label>
              <Textarea id="bio" rows={6} value={p.bio ?? ""} onChange={(e) => setP({ ...p, bio: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="subjects">Subjects (comma separated)</Label>
              <Input id="subjects" value={p.subjects.join(", ")} onChange={(e) => setP({ ...p, subjects: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="link">Default meeting link</Label>
              <Input id="link" value={p.defaultMeetingLink ?? ""} onChange={(e) => setP({ ...p, defaultMeetingLink: e.target.value })} placeholder="https://meet.google.com/…" />
              <p className="text-xs text-muted-foreground">Added to every new booking automatically. You can change it per class.</p>
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" className="bg-ac-brand" disabled={uploading}>Save</Button>
              {msg && <span className={`text-sm ${msg === "Saved" ? "text-emerald-600" : "text-red-600"}`}>{msg}</span>}
            </div>
          </form>
        </Panel>
      )}
    </DashboardPage>
  );
}
