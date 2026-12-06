import { notFound } from "next/navigation";
import { isThemeName, themes } from "../themes";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(themes).map((theme) => ({ theme }));
}

export default async function ThemeLayout({ children, params }: LayoutProps<"/design/[theme]">) {
  const { theme } = await params;
  if (!isThemeName(theme)) notFound();
  return <div className="flex-1 bg-bg">{children}</div>;
}
