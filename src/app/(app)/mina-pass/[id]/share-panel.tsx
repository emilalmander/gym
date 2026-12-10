"use client";

import { useState, useTransition } from "react";
import { Button, Card, FormMessage, cx } from "@/components/ui";
import { setTemplateShares } from "@/lib/actions/templates";

type Group = { id: string; name: string; members: { id: string; name: string }[]; shares: (string | null)[] };
type Choice = "none" | "all" | "some";

/** Tränaren väljer per grupp: inte delat, hela laget eller enskilda spelare. */
export function SharePanel({ templateId, groups }: { templateId: string; groups: Group[] }) {
  return (
    <section aria-labelledby="dela">
      <h2 id="dela" className="mb-3 font-display text-lg font-bold uppercase tracking-wide">
        Vem får passet?
      </h2>
      {groups.length === 0 ? (
        <Card>
          <p className="text-[15px] text-muted">Skapa ett lag under Mina lag först, så kan du dela passet med spelarna.</p>
        </Card>
      ) : (
        <div className="grid gap-3">
          {groups.map((g) => (
            <GroupShare key={g.id} templateId={templateId} group={g} />
          ))}
        </div>
      )}
      <p className="mt-3 text-sm text-faint">Spelarna kan starta passet, ändra övningar, set och reps för sin egen del, eller spara en egen kopia. Ditt pass ändras inte.</p>
    </section>
  );
}

function GroupShare({ templateId, group }: { templateId: string; group: Group }) {
  const initial: Choice = group.shares.includes(null) ? "all" : group.shares.length > 0 ? "some" : "none";
  const [choice, setChoice] = useState<Choice>(initial);
  const [picked, setPicked] = useState<string[]>(group.shares.filter((s): s is string => s !== null));
  const [savedChoice, setSavedChoice] = useState({ choice: initial, picked: group.shares.filter(Boolean).sort().join() });
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [pending, start] = useTransition();
  const dirty = choice !== savedChoice.choice || (choice === "some" && [...picked].sort().join() !== savedChoice.picked);

  function save() {
    setMsg({});
    start(async () => {
      const res = await setTemplateShares({
        template_id: templateId,
        group_id: group.id,
        members: choice === "all" ? null : choice === "some" ? picked : [],
      });
      if (!res.ok) return setMsg({ error: res.error });
      setSavedChoice({ choice, picked: [...picked].sort().join() });
      setMsg({ ok: choice === "none" ? "Passet delas inte längre." : "Delat." });
    });
  }

  return (
    <Card className="!p-4">
      <p className="font-semibold">{group.name}</p>
      <div className="mt-3 grid grid-cols-3 gap-1 rounded-2xl border border-line-strong bg-black/20 p-1" role="radiogroup" aria-label={`Dela med ${group.name}`}>
        {(
          [
            ["none", "Inte delat"],
            ["all", "Hela laget"],
            ["some", "Välj spelare"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={choice === k}
            onClick={() => setChoice(k)}
            className={cx("h-10 rounded-xl text-sm font-semibold transition", choice === k ? "btn-red" : "text-muted hover:text-text")}
          >
            {label}
          </button>
        ))}
      </div>
      {choice === "some" && (
        <div className="mt-3 grid gap-1">
          {group.members.length === 0 && <p className="text-sm text-muted">Inga spelare i laget än.</p>}
          {group.members.map((m) => {
            const on = picked.includes(m.id);
            return (
              <label key={m.id} className="flex min-h-11 items-center gap-3 rounded-xl px-2 hover:bg-white/5">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => setPicked(on ? picked.filter((p) => p !== m.id) : [...picked, m.id])}
                  className="h-5 w-5 accent-[var(--color-red)]"
                />
                <span className="font-semibold">{m.name}</span>
              </label>
            );
          })}
        </div>
      )}
      <div className="mt-3 grid gap-2">
        <FormMessage error={msg.error} success={dirty ? null : msg.ok} />
        {dirty && (
          <Button type="button" onClick={save} disabled={pending || (choice === "some" && picked.length === 0)}>
            {pending ? "Sparar…" : "Spara val"}
          </Button>
        )}
      </div>
    </Card>
  );
}
