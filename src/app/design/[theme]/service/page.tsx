import { ServiceDetailMock } from "@/components/design-mock/service-detail-mock";

export default async function ServiceMockPage({ params }: PageProps<"/design/[theme]/service">) {
  const { theme } = await params;
  return <ServiceDetailMock theme={theme} />;
}
