"use client";

import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api, errorMessage, type User } from "@/lib/api";

export function UserMenu({ user }: { user: User }) {
  const onSignOut = async () => {
    try {
      await api.auth.signOut();
      // A full page load drops everything cached for this user.
      window.location.href = "/signin";
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label="Account menu"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold uppercase text-white"
        >
          {Array.from(user.name || user.email)[0]}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="z-[60] w-60 p-1">
        <div className="border-b border-border px-2 py-2">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <button
          onClick={onSignOut}
          className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
        >
          <LogOut className="size-4 text-muted-foreground" /> Sign out
        </button>
      </PopoverContent>
    </Popover>
  );
}
