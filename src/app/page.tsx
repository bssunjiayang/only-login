import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LoginForm from "./login-form";

export default async function HomePage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="auth-shell">
      <section className="login-card" aria-label="登录">
        <div className="brand-mark">N</div>
        <p className="eyebrow">Next.js + MySQL</p>
        <h1>欢迎回来</h1>
        <p className="subtle">
          使用数据库中的账户密码登录，进入后即可看到一个简单的应用首页。
        </p>
        <LoginForm />
        <p className="hint">默认账号：admin@example.com / admin123456</p>
      </section>
    </main>
  );
}
