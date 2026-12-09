import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-10 pt-8">
      <Link href="/" aria-label="Till startsidan">
        <Logo />
      </Link>
      <div className="mt-12 flex-1 sm:flex-none sm:rounded-[28px] sm:border sm:p-8 sm:glass">{children}</div>
    </main>
  );
}
