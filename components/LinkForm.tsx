"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LinkForm() {
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "ok" | "error">("idle");
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    const res = await fetch("/api/link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    if (res.ok) {
      setState("ok");
      router.refresh();
    } else {
      setState("error");
    }
  }

  return (
    <form className="link-form" onSubmit={submit}>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="6-character code"
        maxLength={6}
        aria-label="Telegram link code"
        autoComplete="off"
      />
      <button className="btn btn-solid" type="submit" disabled={state === "busy" || code.length !== 6}>
        {state === "busy" ? "Linking…" : "Link Telegram"}
      </button>
      {state === "ok" && <span className="ok">Linked. Your follows are now shared with the bot.</span>}
      {state === "error" && <span className="inline-error">Code not found or expired. Send /link to the bot again.</span>}
    </form>
  );
}
