import ThemeToggle from "@/components/ui/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#fff7e8_0%,#f9fafb_45%,#eff6ff_100%)] px-4 py-16 dark:bg-none dark:bg-background">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      {children}
    </main>
  );
}
