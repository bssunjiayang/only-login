import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import DocumentEditor from "./document-editor";

type EditPageProps = {
  searchParams: Promise<{
    file?: string;
  }>;
};

export default async function EditPage({ searchParams }: EditPageProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/");
  }

  const { file } = await searchParams;

  if (!file) {
    redirect("/dashboard");
  }

  return <DocumentEditor filename={file} userEmail={user.email} />;
}
