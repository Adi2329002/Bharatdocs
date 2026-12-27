import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/password-forms";

export default function Page() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
