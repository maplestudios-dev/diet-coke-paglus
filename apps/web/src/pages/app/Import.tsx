import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { PageShell } from "@/components/app/PageShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, ClipboardPaste, Trash2, CheckCircle2, ShoppingBag } from "lucide-react";
import { DEFAULT_KCAL_PER_CAN } from "@/lib/barcodes";

const SOURCES = [
  { id: "blinkit", label: "Blinkit" },
  { id: "swiggy", label: "Swiggy" },
  { id: "instamart", label: "Instamart" },
  { id: "zepto", label: "Zepto" },
  { id: "other", label: "Other" },
] as const;

type SourceId = typeof SOURCES[number]["id"];

const InputSchema = z.object({
  source: z.enum(["blinkit", "swiggy", "instamart", "zepto", "other"]),
  text: z.string().trim().min(10, "Paste at least one order line.").max(20_000, "Too long — paste less."),
});

const EntrySchema = z.object({
  count: z.number().int().min(1).max(200),
  size_ml: z.number().int().nullable(),
  ordered_at: z.string().nullable(),
  product: z.string().min(1).max(200),
  raw: z.string().max(400),
});
type Entry = z.infer<typeof EntrySchema>;

const Import = () => {
  const { userId, loading: authLoading } = useDeviceIdentity();
  const navigate = useNavigate();
  const [source, setSource] = useState<SourceId>("blinkit");
  const [text, setText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [notes, setNotes] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authLoading && !userId) {
      navigate("/");
    }
  }, [authLoading, userId, navigate]);

  if (authLoading || !userId) {
    return (
      <PageShell>
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </PageShell>
    );
  }

  const totalCans = entries.reduce((s, e) => s + e.count, 0);
  const totalKcal = totalCans * DEFAULT_KCAL_PER_CAN;

  const parse = async () => {
    const parsed = InputSchema.safeParse({ source, text });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setParsing(true);
    setEntries([]);
    setNotes("");
    try {
      const { data, error } = await supabase.functions.invoke("parse-orders", {
        body: { source: parsed.data.source, text: parsed.data.text },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const list = z.array(EntrySchema).safeParse(data?.entries ?? []);
      if (!list.success) throw new Error("Bad parse response");
      setEntries(list.data);
      setNotes(data?.notes ?? "");
      if (list.data.length === 0) toast("No Diet Coke items found.");
      else toast.success(`Found ${list.data.length} entr${list.data.length === 1 ? "y" : "ies"}.`);
    } catch (e: any) {
      toast.error(e?.message || "Parse failed");
    } finally {
      setParsing(false);
    }
  };

  const updateEntry = (i: number, patch: Partial<Entry>) => {
    setEntries((prev) => prev.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));
  };

  const removeEntry = (i: number) => {
    setEntries((prev) => prev.filter((_, idx) => idx !== i));
  };

  const confirmAndLog = async () => {
    if (!userId || entries.length === 0) return;
    // Validate again before insert
    const validated = z.array(EntrySchema).safeParse(entries);
    if (!validated.success) {
      toast.error("Some entries are invalid. Fix counts (1–200).");
      return;
    }
    setSaving(true);
    try {
      const rows = validated.data.map((e) => ({
        user_id: userId,
        count: e.count,
        calories: e.count * DEFAULT_KCAL_PER_CAN,
        source: "manual" as const, // 'manual' bucket for imported orders
        logged_at: e.ordered_at ?? new Date().toISOString(),
      }));
      const { error } = await supabase.from("cans").insert(rows);
      if (error) throw error;
      toast.success(`Logged ${totalCans} can${totalCans === 1 ? "" : "s"} from ${source}.`);
      navigate("/leaderboard?tab=month");
    } catch (e: any) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageShell>
      <h1 className="display text-5xl mb-2">IMPORT ORDERS.</h1>
      <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 mb-8">
        Paste your order history. We'll pull out only the Diet Coke.
      </p>

      <div className="space-y-6">
        <div>
          <label className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60 block mb-2">Source</label>
          <div className="flex flex-wrap gap-1">
            {SOURCES.map((s) => (
              <button
                key={s.id}
                onClick={() => setSource(s.id)}
                className={`mono text-[10px] uppercase tracking-[0.3em] px-3 py-2 border-2 transition flex items-center gap-1.5 ${
                  source === s.id ? "border-primary bg-primary text-primary-foreground" : "border-ink/20 hover:border-ink"
                }`}
              >
                <ShoppingBag className="h-3 w-3" /> {s.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-2">
            <label className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60">Order text</label>
            <span className="mono text-[10px] text-ink/40">{text.length}/20000</span>
          </div>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 20_000))}
            rows={10}
            placeholder={`Paste order details here. Example:\n\nOrder #A12345 · Apr 24\nDiet Coke 300ml × 6\nLay's Chips × 2\n\nDiet Coke 12-pack × 1`}
            className="rounded-none border-2 border-ink mono text-sm"
          />
          <div className="flex gap-2 mt-3">
            <Button
              onClick={async () => {
                try {
                  const t = await navigator.clipboard.readText();
                  setText((prev) => (prev ? prev + "\n" + t : t).slice(0, 20_000));
                } catch {
                  toast.error("Clipboard unavailable. Paste manually.");
                }
              }}
              variant="outline"
              className="rounded-none border-2 border-ink bg-transparent uppercase font-bold"
            >
              <ClipboardPaste className="h-4 w-4 mr-1.5" /> Paste
            </Button>
            <Button
              onClick={parse}
              disabled={parsing || text.trim().length < 10}
              className="flex-1 rounded-none bg-primary uppercase font-bold tracking-wider hover:translate-x-[2px] hover:translate-y-[2px] transition"
            >
              {parsing ? <><Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> AI parsing…</> : "Extract Diet Coke entries"}
            </Button>
          </div>
        </div>

        {entries.length > 0 && (
          <div className="border-2 border-ink">
            <div className="grid grid-cols-[60px_1fr_80px_100px_40px] gap-3 px-4 py-2 bg-ink text-background mono text-[10px] uppercase tracking-[0.3em]">
              <div>Cans</div>
              <div>Product</div>
              <div>Size</div>
              <div>Ordered</div>
              <div></div>
            </div>
            {entries.map((e, i) => (
              <div key={i} className="grid grid-cols-[60px_1fr_80px_100px_40px] gap-3 px-4 py-2 border-t border-ink/10 items-center">
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={e.count}
                  onChange={(ev) => updateEntry(i, { count: Math.max(1, Math.min(200, parseInt(ev.target.value || "1", 10) || 1)) })}
                  className="w-full h-9 px-2 border border-ink/30 mono text-sm bg-background"
                />
                <div className="min-w-0">
                  <div className="text-sm truncate">{e.product}</div>
                  <div className="mono text-[10px] text-ink/40 truncate">{e.raw}</div>
                </div>
                <div className="mono text-xs text-ink/70">{e.size_ml ? `${e.size_ml} ml` : "—"}</div>
                <input
                  type="date"
                  value={e.ordered_at ? e.ordered_at.slice(0, 10) : ""}
                  onChange={(ev) => updateEntry(i, { ordered_at: ev.target.value ? new Date(ev.target.value).toISOString() : null })}
                  className="w-full h-9 px-2 border border-ink/30 mono text-xs bg-background"
                />
                <button
                  onClick={() => removeEntry(i)}
                  aria-label="Remove"
                  className="h-9 w-9 flex items-center justify-center border border-ink/30 hover:bg-primary hover:text-primary-foreground hover:border-primary transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <div className="px-4 py-3 border-t-2 border-ink bg-background flex items-center gap-4">
              <div className="display text-2xl text-primary">{totalCans}</div>
              <div className="mono text-[10px] uppercase tracking-[0.3em] text-ink/60">cans · {totalKcal} kcal total</div>
              <Button
                onClick={confirmAndLog}
                disabled={saving || entries.length === 0}
                className="ml-auto rounded-none bg-primary uppercase font-bold tracking-wider hover:translate-x-[2px] hover:translate-y-[2px] transition"
              >
                {saving ? "Saving…" : <><CheckCircle2 className="h-4 w-4 mr-1.5" /> Log all {entries.length}</>}
              </Button>
            </div>
          </div>
        )}

        {notes && (
          <p className="mono text-[10px] uppercase tracking-[0.3em] text-ink/50 italic">AI note: {notes}</p>
        )}
      </div>
    </PageShell>
  );
};

export default Import;