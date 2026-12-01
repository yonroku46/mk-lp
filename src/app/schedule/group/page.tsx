import { redirect } from 'next/navigation';

export default async function GroupScheduleRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ share?: string }>;
}) {
  const { share } = await searchParams;
  redirect(share === 'true' ? '/schedule?share=true' : '/schedule');
}
