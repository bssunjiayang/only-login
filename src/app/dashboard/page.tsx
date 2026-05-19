import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import UploadForm from "./upload-form";

export default async function DashboardPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/");
  }

  return (
    <main className="dashboard-shell">
      <section className="dashboard-panel">
        <div className="dashboard-top">
          <div>
            <p className="eyebrow">已登录</p>
            <h1>文件上传</h1>
          </div>
          <form action="/api/logout" method="post">
            <button className="logout-button" type="submit">
              退出
            </button>
          </form>
        </div>
        <p className="subtle">
          当前账号：{user.email}。上传图片或 PDF 后会进入编辑模式，左侧选择页面，中间预览，右侧显示 OCR 结果。
        </p>
        <UploadForm />
      </section>
    </main>
  );
}
