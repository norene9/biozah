import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/firebase/server";
import { LoginForm } from "./login-form";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";

export default async function AdminLoginPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (await getCurrentAdmin()) redirect(`/${lang}/admin`);
  const { login } = await getDictionary(lang as Locale);
  return (
    <main>
      <section className="admin-login">
        <p className="eyebrow">{login.eyebrow}</p>
        <h1>{login.title}</h1>
        <p>{login.subtitle}</p>
        <LoginForm dict={login} />
      </section>
    </main>
  );
}
