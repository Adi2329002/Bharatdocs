import type { Metadata } from "next";
import { About } from "@/components/site/about";

export const metadata: Metadata = { title: "About", description: "Why BharatDocs exists, and the people who built it." };

export default function Page() {
  return <About />;
}
