import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogTrigger, DialogFooter
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { t as translateNow, useT } from "@/lib/i18n";
import { toast } from "sonner";

export const DocumentShare = ({ documentId }: { documentId: string }) => {
  const t = useT();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleInvite = async () => {
    if (!email) return;
    setLoading(true);
    try {
      await api.documents.invite(documentId, email);
      toast.success(translateNow("Collaborator added!"));
      setEmail("");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" aria-label={t("Share")} className="h-8 gap-2 max-sm:px-2.5">
          <UserPlus className="size-4" />
          <span className="max-sm:hidden">{t("Share")}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Share document")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-4">
          <p className="text-sm text-muted-foreground">{t("Enter the email of the BharatDocs account you want to share with. They will be able to edit.")}</p>
          <Input 
              type="email"
              aria-label={t("Email")}
              placeholder="name@example.com" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
            />
        </div>
        <DialogFooter>
          <Button onClick={handleInvite} disabled={loading}>
            {t(loading ? "Inviting..." : "Invite")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
