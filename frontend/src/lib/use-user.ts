"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

export const useUser = () => useQuery({ queryKey: ["me"], queryFn: api.auth.me });

/** For pages that need an account: sends signed-out visitors to the login page and back afterwards. */
export function useRequiredUser() {
  const { data: user, error } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (user === null) router.replace(`/signin?next=${encodeURIComponent(window.location.pathname)}`);
  }, [user, router]);

  return { user: user ?? null, error };
}
