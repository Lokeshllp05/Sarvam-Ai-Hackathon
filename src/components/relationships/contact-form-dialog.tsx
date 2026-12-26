"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import {
  CONTACT_STATUSES,
  SUPPORTED_LANGUAGES,
  relationshipCreateSchema,
} from "@/lib/validations/relationship";
import type { Relationship } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { z } from "zod";

type ContactFormValues = z.input<typeof relationshipCreateSchema>;

interface ContactFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialContact?: Relationship | null;
  onSaved: (relationship: Relationship) => void;
}

export function ContactFormDialog({
  open,
  onOpenChange,
  initialContact,
  onSaved,
}: ContactFormDialogProps) {
  const isEditing = Boolean(initialContact);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(relationshipCreateSchema),
    defaultValues: {
      name: "",
      relationship_type: "",
      phone_number: "",
      preferred_language: "te-IN",
      notes: "",
      contact_frequency_days: 7,
      reminders_enabled: true,
      contact_status: "active",
    },
  });

  useEffect(() => {
    if (open) {
      if (initialContact) {
        reset({
          name: initialContact.name,
          relationship_type: initialContact.relationship_type,
          phone_number: initialContact.phone_number,
          preferred_language: initialContact.preferred_language,
          notes: initialContact.notes,
          contact_frequency_days: initialContact.contact_frequency_days,
          reminders_enabled: initialContact.reminders_enabled,
          contact_status: initialContact.contact_status,
        });
      } else {
        reset({
          name: "",
          relationship_type: "",
          phone_number: "",
          preferred_language: "te-IN",
          notes: "",
          contact_frequency_days: 7,
          reminders_enabled: true,
          contact_status: "active",
        });
      }
    }
  }, [open, initialContact, reset]);

  async function onSubmit(values: ContactFormValues) {
    setServerError(null);

    try {
      const endpoint = initialContact
        ? `/api/relationships/${initialContact.id}`
        : "/api/relationships";
      const method = initialContact ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const payload = await response.json();
      if (!response.ok) {
        setServerError(payload.error ?? "Unable to save contact.");
        return;
      }

      onSaved(payload.relationship);
      onOpenChange(false);
    } catch {
      setServerError("Network error while saving contact. Please retry.");
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setServerError(null);
    }
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? `Edit ${initialContact?.name}` : "Add someone special"}
          </DialogTitle>
          <DialogDescription>
            Set a comfortable check-in cadence and language. Nothing is ever
            sent or called automatically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <Alert variant="destructive">
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                placeholder="e.g., Grandma"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="relationship_type">Relationship</Label>
              <Input
                id="relationship_type"
                placeholder="e.g., Grandmother, Uncle"
                {...register("relationship_type")}
              />
              {errors.relationship_type && (
                <p className="text-xs text-destructive">
                  {errors.relationship_type.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="phone_number">Phone number</Label>
              <Input
                id="phone_number"
                type="tel"
                placeholder="e.g., +91 98765 43210"
                {...register("phone_number")}
              />
              {errors.phone_number && (
                <p className="text-xs text-destructive">
                  {errors.phone_number.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="preferred_language">Preferred language</Label>
              <select
                id="preferred_language"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                {...register("preferred_language")}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contact_frequency_days">
                Call cadence (days)
              </Label>
              <Input
                id="contact_frequency_days"
                type="number"
                min={1}
                max={365}
                {...register("contact_frequency_days")}
              />
              {errors.contact_frequency_days && (
                <p className="text-xs text-destructive">
                  {errors.contact_frequency_days.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contact_status">Boundary status</Label>
              <select
                id="contact_status"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                {...register("contact_status")}
              >
                {CONTACT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status === "active"
                      ? "Active"
                      : status === "paused"
                        ? "Paused"
                        : "Do not contact"}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="reminders_enabled"
              type="checkbox"
              className="h-4 w-4 rounded border-input"
              {...register("reminders_enabled")}
            />
            <Label htmlFor="reminders_enabled" className="font-normal">
              Show gentle due reminders on dashboard
            </Label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Personal notes (optional)</Label>
            <Textarea
              id="notes"
              rows={3}
              placeholder="e.g., Prefers evening calls after 6 PM; loves talking about her garden."
              {...register("notes")}
            />
            {errors.notes && (
              <p className="text-xs text-destructive">{errors.notes.message}</p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {isEditing ? "Save changes" : "Add contact"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
