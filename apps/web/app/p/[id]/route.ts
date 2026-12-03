import { redirect } from 'next/navigation';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Short proof link: /p/<id> -> /v/<token> */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const rows = await q<{ token: string }>('SELECT token FROM proofs WHERE id = $1', [id]);
  if (!rows[0]) redirect('/verify');
  redirect(`/v/${rows[0].token}`);
}
