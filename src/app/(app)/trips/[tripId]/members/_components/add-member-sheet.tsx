"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { Link as LinkIcon, Plus, Users } from "lucide-react";
import { Button, Field, Icon, Sheet, Toast } from "@/components/tp";
import { format, getStrings } from "@/strings";
import { addNameOnlyMemberAction } from "../actions";

/** S16 "add": the Trip creator adds a name-only Member. */
export function AddMemberSheet({ tripId }: { tripId: string }) {
  const t = getStrings().members;
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await addNameOnlyMemberAction({ tripId, name });
      if (result.ok) {
        setToast(format(t.list.added, { name: name.trim() }));
        setName("");
        setError(null);
        setOpen(false);
        return;
      }
      setError(result.error === "invalid" ? t.add.nameError : result.error === "forbidden" ? t.errors.forbidden : t.errors.failed);
    });
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        trigger={
          <Button variant="secondary" size="sm" icon={Plus}>
            {t.list.addName}
          </Button>
        }
        title={t.add.title}
        footer={
          <Button type="submit" form={formId} block icon={Plus} busy={pending}>
            {t.add.submit}
          </Button>
        }
      >
        <form id={formId} onSubmit={submit} noValidate>
          <Field
            label={t.add.name}
            help={t.add.nameHelp}
            error={error ?? undefined}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            autoComplete="off"
            required
          />
          <p className="m-0 mt-4 flex gap-2 text-small text-ink-muted">
            <Icon icon={Users} size={18} className="mt-0.5 shrink-0" />
            {t.add.noteMoney}
          </p>
          <p className="m-0 mt-2 flex gap-2 text-small text-ink-muted">
            <Icon icon={LinkIcon} size={18} className="mt-0.5 shrink-0" />
            {t.add.noteClaim}
          </p>
        </form>
      </Sheet>
      <Toast message={toast} onDismiss={() => setToast("")} className="fixed inset-x-0 bottom-6 z-50" />
    </>
  );
}
