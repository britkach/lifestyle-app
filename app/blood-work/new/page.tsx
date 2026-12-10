"use client";
import Link from "next/link";
import BloodPanelForm from "@/components/BloodPanelForm";

export default function NewPanel() {
  return (
    <div className="max-w-2xl mx-auto">
      <Link href="/blood-work" className="text-sm text-accent">← Blood Work</Link>
      <h1 className="text-2xl font-bold mt-2 mb-4">Add lab panel</h1>
      <BloodPanelForm />
    </div>
  );
}
