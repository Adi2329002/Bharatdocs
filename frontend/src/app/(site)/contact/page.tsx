import type { Metadata } from "next";
import { Contact } from "@/components/site/contact";

export const metadata: Metadata = { title: "Contact us", description: "Write to the people behind BharatDocs." };

export default function Page() {
  return <Contact />;
}
