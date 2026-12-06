import { GuestHomeMock } from "@/components/design-mock/guest-home-mock";

export default async function GuestMockPage({ params }: PageProps<"/design/[theme]">) {
  const { theme } = await params;
  return <GuestHomeMock theme={theme} />;
}
